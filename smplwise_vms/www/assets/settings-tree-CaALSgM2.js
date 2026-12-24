const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{o as c,q as L,f4 as a,b as n,eU as j,A as d,n as W,E as k,a as vt,K as Ut,c as Tt,eS as It,av as I,El as yi,Em as Ks,z as tt,io as Qe,En as os,bh as Rs,ey as _i,m0 as Es,dy as ki,e$ as te,jM as xi,as as Ha,Ce as Ei,bg as Oi,Eo as Si,Ep as Ys,by as Pi,bu as Mi,O as Ua,J as ls,bl as Gs,rr as Va,af as Ci,aW as zi,at as ds,ah as Ni,fO as Ti,cE as Xs,f5 as Di,o4 as Ii,Eq as Js,Er as Os,iq as Yt,ir as Ri,Es as Li,Et as ji,Eu as Ai,Ev as Bi,Ew as Fi,Ex as qi,Ey as Hi,Ez as Ui,hm as Qs,ec as f,eW as Ze,EA as Vi,ip as Wi,nq as Ki,zt as Yi,xk as Gi,EB as Xi,zu as Ji,bj as Qi,bi as Zi,bk as tr,it as er,Q as sr,EC as Wa,ED as ar,EE as Zs,EF as ir,is as rr}from"./index-DPJXFNu7.js";import{E as wt,n as b,g as Ls,h as js,i as C,j as gt,a as z,w as As,T as nr,k as or,o as lr,J as dr,b as cr,c as hr,d as pr,e as ur,r as mr,l as fr,p as vr,s as $r,m as br,f as gr,M as wr,t as yr}from"./meters-page-base-DWbZR-0j.js";import{e as w,a as Et,b as B,c as Ve,d as ta,t as ea,f as Ss,g as Ps,h as _r,s as kr,P as xr,i as Er,j as Or,k as Sr,l as fe,m as Pr,n as Q,A as Mr,o as Cr,B as zr,p as Nr,q as Tr,r as Dr,E as cs,u as Ir,v as He,w as Ae,x as Rr,y as Lr,z as jr,N as sa,C as aa,W as Ka,D as Ya,F as Bs,G as ia,H as Ar,I as Br,J as Fr,K as qr,L as Hr,M as ra}from"./electricity-billing-CJpyjFwF.js";import"./sw-table-DyXmNOCd.js";import{g as ae,h as Ms,j as se,k as hs,p as ee,i as rt,d as Dt,m as ps,a as M,e as Fs,f as N,l as Gt,n as Ur,N as Ga,o as at,q as na,r as Nt,s as Ne,c as oa,t as Vr,M as Wr,u as qs,v as Xa,b as Kr}from"./elec-format-BQBZfodM.js";import{h as R,g as Z,j as F,a as la,c as Yr}from"./routes-C8c3jmzy.js";import{e as yt}from"./styles-0qp8rgOp.js";import{b as Te}from"./day-key-Btb2mbNZ.js";import{c as Ja,a as Qa}from"./chart-dir-DWBS0-ZD.js";import{s as Gr}from"./doors-uM1cUeBw.js";import{p as us,a as da,e as ca,i as ha,g as Xr}from"./meter-readings-B9tvfMry.js";import{_ as he}from"./sw-logo-art-PLtEZJxU.js";import{a as Jr}from"./customers-11kGVMg_.js";import{b as pa,w as Qr,c as Zr,a as tn,d as ua,e as en,f as sn}from"./customer-form-R-_xgU3o.js";import{c as ts}from"./confirm-dialog-lrBIhUt1.js";import"./sw-chip-choice-Bkx07ZpL.js";import"./sw-place-tree-BkN0Co4u.js";import{a as H,f as Ft,g as pe,e as an,h as Za,i as rn,b as ms,c as nn,j as Be}from"./format-Eb6WLxLB.js";import{e as on,s as fs}from"./electricity-totals-BXxrCxF_.js";import{b as be}from"./bubble-chrome-D6SZKjb7.js";import{c as qt,L as vs,n as ti,S as ma}from"./electricity-control-DakYy6Eh.js";import{w as Fe,o as Ue,x as ln,y as fa,z as dn,s as va,j as Cs,U as cn,i as hn,a as pn,b as un,T as $a,e as mn}from"./model-JKlURmis.js";import{g as fn}from"./way-back-DThSmKsy.js";import{m as vn,M as $n,s as bn}from"./meter-card-base-_ADEup2k.js";import"./sw-pager-iQBJdKgr.js";var gn=Object.defineProperty,wn=Object.getOwnPropertyDescriptor,ge=(t,e,s,i)=>{for(var r=i>1?void 0:i?wn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&gn(e,s,r),r};const ba="sw.elec.accounts.view";let ie=class extends wt{constructor(){super(...arguments),this.st="loading",this.rows=[],this.q="",this.view="table",this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.status=t=>t.stale?n`<span class="chip c-warn">${a("מונה לא מדווח")}</span>`:n`<span class="chip c-ok">${a("תקין")}</span>`,this.last=t=>{const e=t.account.last_bill;return e?n`${e.number?b(e.number):a("טיוטה")} ${Ls(e.state)}`:n`<span class="mut">-</span>`},this.statusCell=t=>t.stale?n`<span class="chip" data-tone="warn">${a("מונה לא מדווח")}</span>`:n`<span class="chip" data-tone="ok">${a("תקין")}</span>`,this.lastCell=t=>{const e=t.account.last_bill;return e?n`${e.number?b(e.number):a("טיוטה")} ${js(e.state)}`:n`<span class="mut">-</span>`}}connectedCallback(){super.connectedCallback(),this.narrowMq=globalThis.matchMedia?.("(max-width: 1100px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow();try{this.view=localStorage.getItem(ba)==="cards"?"cards":"table"}catch{}this.load()}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),super.disconnectedCallback()}async load(){this.st="loading";try{this.rows=await w().listAccounts(),this.st=this.rows.length?"ready":"empty"}catch{this.st="error"}}setView(t){this.view=t;try{localStorage.setItem(ba,t)}catch{}}columns(t){const e=[{key:"name",label:a("חשבון"),render:s=>n`<a class="t1" href=${R.account(s.account.id)} @click=${i=>i.stopPropagation()}>${s.account.name}</a>`},{key:"customer",label:a("לקוח"),render:s=>ae(s.account)},...this.narrow?[]:[{key:"formula",label:a("נוסחה"),kind:["muted","truncate"],render:s=>s.account.formula.sentence_he,cellTitle:s=>s.account.formula.sentence_he}],{key:"period",label:a("תקופה"),render:s=>Ms(s.account.period_months,s.account.period_anchor_day,s.account.period_anchor_month)},{key:"kwh",label:a("צריכה בתקופה"),kind:"num",render:s=>se(s.kwh)}];return t&&e.push({key:"amount",label:a("סכום עד כה"),kind:"num",render:s=>s.amount!==void 0?hs(s.amount):""},{key:"last",label:a("חיוב אחרון"),kind:"status",render:s=>this.lastCell(s)}),e.push({key:"state",label:a("מצב"),kind:"status",render:s=>this.statusCell(s)}),e}render(){const t=j(),e=t.bills;if(!t.accounts)return n`<div class="page" data-elec="accounts" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לצפות בחשבונות"))}</div>`;const s=this.q.trim(),i=this.rows.filter(l=>!s||l.account.name.includes(s)||!!l.account.customer?.name.includes(s)),r=n`<div class="row">
      <input type="search" data-search aria-label=${a("חיפוש חשבון או לקוח")} placeholder=${a("חיפוש חשבון או לקוח")} .value=${this.q} @input=${l=>this.q=l.target.value} />
      ${this.phone?d:n`<sw-segmented label=${a("תצוגה")} value=${this.view} @change=${l=>this.setView(l.detail.value)}
        .options=${[{value:"cards",label:a("כרטיסים"),attrs:{"data-view":"cards"}},{value:"table",label:a("טבלה"),attrs:{"data-view":"table"}}]}></sw-segmented>`}
      <span class="sp"></span>
      ${t.keeps?n`<a class="btn pri ${this.phone?"sm":""}" data-new-account href=${R.accountNew()}>${a("+ חשבון חדש")}</a>`:d}
    </div>`;let o;return this.st==="loading"?o=gt(6):this.st==="error"?o=C("error","warning",a("לא ניתן לטעון את החשבונות"),{label:a("נסה שוב"),run:()=>void this.load()}):this.st==="empty"?o=C("empty","bolt",a("אין חשבונות עדיין"),t.keeps?{label:a("+ חשבון חדש"),primary:!0,run:()=>Z(F.accountNew())}:void 0):i.length?this.phone?o=n`<div class="list" data-elec-list>${i.map(l=>n`<a class="li" href=${R.account(l.account.id)} data-account-row=${l.account.id}>
        <div class="grow"><div class="t1">${l.account.name}</div><div class="t2">${ae(l.account)} · ${b(se(l.kwh))} ${a("קוט״ש")}${e&&l.amount!==void 0?n` · ${b(hs(l.amount))}`:d}</div></div>${this.status(l)}</a>`)}</div>`:this.view==="cards"?o=n`<div class="grid-cards" data-elec-list>${i.map(l=>n`<div class="card" data-account-row=${l.account.id}>
        <div class="row"><a class="rowlink h3" href=${R.account(l.account.id)}>${l.account.name}</a><span class="sp"></span>${this.status(l)}</div>
        <div class="mut">${ae(l.account)} · ${Ms(l.account.period_months,l.account.period_anchor_day,l.account.period_anchor_month)}</div>
        <div class="row" style="margin-block-start:10px;align-items:baseline"><span class="big">${b(se(l.kwh))}</span><span class="mut">${a("קוט״ש בתקופה")}</span><span class="sp"></span>${e&&l.amount!==void 0?n`<b class="big amt">${b(hs(l.amount))}</b>`:d}</div>
        ${e?n`<div class="mut" style="margin-block-start:6px">${a("חיוב אחרון:")} ${this.last(l)}</div>`:d}</div>`)}</div>`:o=n`<sw-table class="t card flush" data-elec-list no-focus-rows .columns=${this.columns(e)} .rows=${i}
        .rowAttrs=${l=>({"data-account-row":l.account.id})}
        @row-select=${l=>Z(F.account(l.detail.row.account.id))}></sw-table>`:o=C("empty","search",a("לא נמצאו חשבונות")),n`<div class="page" data-elec="accounts" data-state=${this.st==="ready"&&!i.length?"empty":this.st}>
      ${this.st==="ready"||this.st==="empty"||this.st==="loading"?r:d}
      ${o}
    </div>`}};ge([c()],ie.prototype,"st",2);ge([c()],ie.prototype,"rows",2);ge([c()],ie.prototype,"q",2);ge([c()],ie.prototype,"view",2);ge([c()],ie.prototype,"narrow",2);ie=ge([L("elec-accounts-list")],ie);var yn=Object.defineProperty,_n=Object.getOwnPropertyDescriptor,jt=(t,e,s,i)=>{for(var r=i>1?void 0:i?_n(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&yn(e,s,r),r};let Ot=class extends vt{constructor(){super(...arguments),this.account=null,this.open=!1,this.choice="last",this.from="",this.to="",this.busy=!1,this.error="",this.errorBill="",this.existing=[],this.skin=new Ut(this)}willUpdate(t){if(t.has("open")&&this.open&&this.account){this.choice="last",this.error="",this.errorBill="";const e=this.periods();this.from=e.last.from,this.to=e.last.to,w().listBills({account_id:this.account.id}).then(s=>this.existing=s.items).catch(()=>this.existing=[])}}periods(){const t=this.account,e=Et(),s=ee(e,t.period_months,t.period_anchor_day,t.period_anchor_month),i=Te(s.from,-1);return{last:{from:ee(i,t.period_months,t.period_anchor_day,t.period_anchor_month).from,to:i},current:{from:s.from,to:e}}}range(){const t=this.periods();return this.choice==="last"?t.last:this.choice==="current"?t.current:{from:this.from,to:this.to}}rangeError(){return this.choice!=="range"?"":!rt(this.from)||!rt(this.to)?a("צריך לבחור תאריך התחלה ותאריך סיום"):this.to<this.from?a("תאריך הסיום חייב להיות אחרי תאריך ההתחלה"):""}overlap(){const t=this.range();return this.existing.find(e=>e.state!=="void"&&e.state!=="draft"&&!(t.to<e.period.from||t.from>e.period.to))}close(){this.open=!1,this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}async create(){if(!this.account||this.busy)return;this.busy=!0,this.error="",this.errorBill="";const t=this.range(),e=this.choice==="last"?{kind:"last"}:{kind:"range",from:t.from,to:t.to};try{const s=await w().createBill(this.account.id,e);this.close(),Z(F.bill(s.id))}catch(s){this.error=B(s),s instanceof Tt&&(Ve(s)==="period_overlap"||Ve(s)==="draft_exists")&&(this.errorBill=String(s.body.details?.bill_id??""))}finally{this.busy=!1}}render(){const t=this.account;if(!t)return d;const e=this.periods(),s=this.overlap(),i=this.rangeError(),r=(o,l,h)=>n`<label class="li ${this.choice===o?"sel":""}"><input type="radio" name="period" data-period=${o} .checked=${this.choice===o} @change=${()=>{this.choice=o,this.error=""}} /><span class="ind"></span>
      <div class="grow"><div class="t1">${l}</div>${h?n`<div class="t2">${h}</div>`:d}</div></label>`;return n`<elec-dialog heading=${a("הפקת חיוב")} ?open=${this.open} data-bill-create @close=${()=>this.close()}>
      <div class="mut">${t.name}</div>
      <div class="list" role="radiogroup" aria-label=${a("תקופה")}>
        ${r("last",a("התקופה האחרונה"),b(Dt(e.last.from,e.last.to)))}
        ${r("current",a("התקופה הנוכחית עד היום"),b(Dt(e.current.from,e.current.to)))}
        ${r("range",a("טווח אחר"),d)}
      </div>
      ${this.choice==="range"?n`<div class="form">
            <div class="fld"><label for="bf">${a("מתאריך")}</label><input id="bf" type="date" lang=${It()} name="from" data-range-from .value=${this.from} @change=${o=>this.from=o.target.value} /></div>
            <div class="fld"><label for="bt">${a("עד תאריך")}</label><input id="bt" type="date" lang=${It()} name="to" data-range-to .value=${this.to} @change=${o=>this.to=o.target.value} /></div>
          </div>`:d}
      ${i?z("err",i):d}
      ${s?z("err",n`${a("כבר קיים חיוב")} ${b(s.number??"")} ${a("לתקופה הזו. אפשר")} <a class="lnk" href=${R.bill(s.id)}>${a("לתקן אותו")}</a> ${a("במקום ליצור חדש.")}`):d}
      ${this.error&&!s?z("err",n`${this.error}${this.errorBill?n` <a class="lnk" href=${R.bill(this.errorBill)}>${a("לפתיחת החיוב")}</a>`:d}`):d}
      <sw-button variant="primary" slot="actions" data-create ?disabled=${this.busy||!!s||!!i} @click=${()=>void this.create()}>${a("יצירת טיוטה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.close()}>${a("ביטול")}</sw-button>
    </elec-dialog>`}};Ot.styles=[yt,W`:host { display: contents; }`];jt([k({attribute:!1})],Ot.prototype,"account",2);jt([k({type:Boolean,reflect:!0})],Ot.prototype,"open",2);jt([c()],Ot.prototype,"choice",2);jt([c()],Ot.prototype,"from",2);jt([c()],Ot.prototype,"to",2);jt([c()],Ot.prototype,"busy",2);jt([c()],Ot.prototype,"error",2);jt([c()],Ot.prototype,"errorBill",2);jt([c()],Ot.prototype,"existing",2);Ot=jt([L("elec-bill-create")],Ot);function ei(t){if(!t)return[];const e=[],s=t.same_period_last_year,i=!!s&&t.previous.some(r=>r.from===s.from&&r.to===s.to&&r.kwh!==null);s&&s.kwh!==null&&!i&&e.push({key:"ly",label:ps(s.to),title:a("אותה תקופה אשתקד, {range}",{range:Dt(s.from,s.to)}),kwh:Number(s.kwh),kind:"ly",partial:s.status==="partial"});for(const r of t.previous.slice(-12))e.push({key:`p${r.to}`,label:ps(r.to),title:Dt(r.from,r.to),kwh:r.kwh===null?null:Number(r.kwh),kind:"prev",partial:r.status==="partial",lyMark:!!s&&r.from===s.from&&r.to===s.to});return t.current&&e.push({key:"cur",label:ps(t.current.to),title:a("התקופה הנוכחית, {range}",{range:Dt(t.current.from,t.current.to)}),kwh:Number(t.current.kwh),kind:"cur",partial:!1}),e}const kn=24;function xn(t,e,s,i,r=4){const o=Math.min(r,s/2,i);return`M${t},${e+i} V${e+o} Q${t},${e} ${t+o},${e} H${t+s-o} Q${t+s},${e} ${t+s},${e+o} V${e+i} Z`}function En(t){const e=new Set;let s=null;for(const i of t)i.kwh!==null&&((i.kind==="cur"||i.kind==="ly"||i.lyMark)&&e.add(i.key),(!s||i.kwh>s.kwh)&&(s=i));return s&&e.add(s.key),e}const Hs=t=>ei(t).some(e=>e.kind!=="cur"&&e.kwh!==null);var On=Object.defineProperty,Sn=Object.getOwnPropertyDescriptor,Zt=(t,e,s,i)=>{for(var r=i>1?void 0:i?Sn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&On(e,s,r),r};let Rt=class extends vt{constructor(){super(...arguments),this.series=null,this.table="sr",this.print=!1,this.height=200,this.w=640,this.showTable=!1,this.hot=null}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(t=>{const e=Math.round(t[0].contentRect.width);e>120&&Math.abs(e-this.w)>2&&(this.w=e)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect()}render(){const t=ei(this.series);if(!Hs(this.series))return d;const e=this.w,s=this.height,i=12,r=18,o=22,l=t.length,h=(e-i*2)/l,m=t.map(O=>O.kwh??0),p=Math.max(...m,1)*1.12,v=Math.min(h*.68,kn),y=O=>O/p*(s-r-o),_=s-o,x=Ja(),g=O=>Qa(O,h,e,i,x),D=O=>g(O)+(h-v)/2,U=h<30?2:1,is=En(t),q=h>=30,G=t.find(O=>O.kind==="cur"),Bt=t.find(O=>O.kind==="ly"||O.lyMark),ut=Bt&&Bt.kwh!==null?_-y(Bt.kwh):null,je=t.some(O=>O.partial),Ee=a("צריכה לפי תקופה: {list}",{list:t.filter(O=>O.kwh!==null).map(O=>`${O.label} ${M(O.kwh)} ${a("קוט״ש")}`).join(", ")}),Oe=this.hot===null?-1:t.findIndex(O=>O.key===this.hot),Mt=Oe>=0?t[Oe]:null;return n`
      <svg viewBox="0 0 ${e} ${s}" role="img" aria-label=${Ee} data-elec-chart @pointerleave=${()=>this.hot=null}>
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--c-bar2)"></rect><rect width="2.5" height="6" fill="var(--c-bar)" opacity="0.55"></rect></pattern>
        </defs>
        <line class="grid" x1=${i} x2=${e-i} y1=${_} y2=${_}></line>
        ${ut!==null&&G?I`<line class="lyline" x1=${i} x2=${e-i} y1=${ut} y2=${ut}></line>`:d}
        ${t.map((O,Se)=>{const Ct=D(Se),le=Ct+v/2,$=O.kind==="ly"?a("אשתקד"):O.label,E=Se%U===0||O.kind!=="prev"?I`<text x=${le} y=${s-6} text-anchor="middle">${$}</text>`:d,A=this.hot===O.key,de=I`<rect class="hit" x=${g(Se)} y=${r-10} width=${h} height=${s-r+10-o+4}></rect>`,ce=()=>this.hot=O.key,Ws=()=>{this.hot===O.key&&(this.hot=null)};if(O.kwh===null)return I`<g class=${A?"band hot":"band"} data-bar="gap" tabindex="0" aria-label=${`${O.title}: ${a("אין נתונים")}`} @pointerenter=${ce} @focus=${ce} @blur=${Ws}>
              ${de}<line class="gap" x1=${le-5} x2=${le+5} y1=${_-4} y2=${_-4}></line>${E}</g>`;const rs=Math.max(2,y(O.kwh)),ns=_-rs,bi=O.lyMark?I`<rect class="ly" x=${Ct-2} y=${ns-2} width=${v+4} height=${rs+2} rx="4"></rect>`:d,gi=O.kind==="cur"?"bar":O.kind==="ly"?"ly":O.partial?"part":"bar2",wi=q&&is.has(O.key)?I`<text class="v" x=${le} y=${ns-5} text-anchor="middle">${M(O.kwh).replace(/\.00$/,"")}</text>`:d;return I`<g class=${A?"band hot":"band"} data-bar=${O.kind} tabindex="0" aria-label=${`${O.title}: ${M(O.kwh)} ${a("קוט״ש")}${O.partial?` (${a("נתונים חלקיים")})`:""}`} @pointerenter=${ce} @focus=${ce} @blur=${Ws}>
            ${de}<path class=${gi} d=${xn(Ct,ns,v,rs)}></path>
            ${bi}${wi}${E}</g>`})}
      </svg>
      ${Mt?n`<div class="tip" role="tooltip" data-chart-tip style=${`left:${(D(Oe)+v/2)/e*100}%; inset-block-start:${(Mt.kwh===null?_-8:_-Math.max(2,y(Mt.kwh)))/s*100}%`}>
            <b>${Mt.kwh===null?a("אין נתונים"):`${M(Mt.kwh)} ${a("קוט״ש")}`}</b><small>${Mt.title}${Mt.partial?` · ${a("נתונים חלקיים")}`:""}</small>
          </div>`:d}
      <div class="legend">
        ${G?n`<span><i class="l-cur"></i>${a("התקופה הנוכחית")}</span>`:d}
        <span><i class="l-prev"></i>${a("תקופות קודמות")}</span>
        ${Bt?n`<span><i class="l-ly"></i>${a("אותה תקופה אשתקד")}</span>`:d}
        ${je?n`<span><i class="l-part"></i>${a("נתונים חלקיים")}</span>`:d}
      </div>
      ${this.renderTable(t)}
    `}renderTable(t){const e=n`<div class=${this.table==="sr"?"sr":"tw"}><table data-elec-chart-table>
      <thead><tr>${t.map(s=>n`<th scope="col" title=${s.title}>${s.kind==="ly"?a("אשתקד"):s.label}</th>`)}</tr></thead>
      <tbody><tr>${t.map(s=>n`<td>${s.kwh===null?"-":M(s.kwh)}</td>`)}</tr></tbody>
    </table></div>`;return this.table==="details"?n`<button type="button" class="tgl" data-chart-table-toggle aria-expanded=${this.showTable} @click=${()=>this.showTable=!this.showTable}>${this.showTable?a("הסתרת טבלת מספרים"):a("טבלת מספרים")}</button>${this.showTable?e:d}`:e}};Rt.styles=W`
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
  `;Zt([k({attribute:!1})],Rt.prototype,"series",2);Zt([k()],Rt.prototype,"table",2);Zt([k({type:Boolean,reflect:!0})],Rt.prototype,"print",2);Zt([k({type:Number})],Rt.prototype,"height",2);Zt([c()],Rt.prototype,"w",2);Zt([c()],Rt.prototype,"showTable",2);Zt([c()],Rt.prototype,"hot",2);Rt=Zt([L("elec-chart")],Rt);const Pn=t=>Z(F.bill(t.id)),Mn=t=>t.stopPropagation();function Cn(t){return[{key:"number",label:a("מספר"),render:e=>n`<a data-content class="t1" href=${R.bill(e.id)} @click=${Mn}>${e.number?n`<span class="num">${e.number}</span>`:n`<span class="mut">${a("טיוטה")}</span>`}</a>${e.waits_for?n`<div class="t2" data-waits style="white-space:normal">${As(e)}</div>`:d}`},...t?[]:[{key:"customer",label:a("לקוח"),render:e=>e.customer.name},{key:"account",label:a("חשבון"),render:e=>e.account_name}],{key:"period",label:a("תקופה"),render:e=>n`<span class="num">${Dt(e.period.from,e.period.to)}</span>`},{key:"kwh",label:a("קוט״ש"),kind:"num",render:e=>M(e.kwh)},{key:"total",label:a("סה״כ לתשלום"),kind:"num",render:e=>Fs(e.total)},{key:"state",label:a("מצב"),kind:"status",render:e=>js(e.state)},{key:"issued",label:a("הונפק"),hideBelow:"tablet",render:e=>n`<span class="num">${e.issue_date?N(e.issue_date):"-"}</span>`}]}function Us(t,e){return e.phone?n`<div class="list" data-elec-bills>
      ${t.map(s=>n`<a data-content class="li" href=${R.bill(s.id)} data-bill-row=${s.id} data-bill-state=${s.state}>
          <div class="grow"><div class="t1">${s.number?n`<span class="num">${s.number}</span>`:a("טיוטה")} · ${s.account_name}</div><div class="t2">${Dt(s.period.from,s.period.to)} · <span class="num">${M(s.kwh)}</span> ${a("קוט״ש")}</div>${s.waits_for?n`<div class="t2" data-waits>${As(s)}</div>`:d}</div>
          <div style="text-align:end"><b class="num">${Fs(s.total)}</b><div style="margin-block-start:4px">${Ls(s.state)}</div></div>
        </a>`)}
    </div>`:n`<sw-table class="t card flush" data-elec-bills no-focus-rows .columns=${Cn(!!e.compact)} .rows=${t}
    .rowAttrs=${s=>({"data-bill-row":String(s.id),"data-bill-state":String(s.state)})}
    @row-select=${s=>Pn(s.detail.row)}></sw-table>`}let zs=null,ga=!1;const Ns=new Set,lt=()=>zs;function Ql(t,e=!!t){if(!(!t&&!zs&&e===ga)){zs=t,ga=e;for(const s of Ns)s.requestUpdate()}}class es{constructor(e){this.host=e,e.addController(this)}hostConnected(){Ns.add(this.host)}hostDisconnected(){Ns.delete(this.host)}}var zn=Object.defineProperty,Nn=Object.getOwnPropertyDescriptor,_t=(t,e,s,i)=>{for(var r=i>1?void 0:i?Nn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&zn(e,s,r),r};let mt=class extends wt{constructor(){super(...arguments),this.live=new es(this),this.accountId="",this.tab="status",this.st="loading",this.err="",this.status=null,this.hist=null,this.histMonths=12,this.histSt="loading",this.bills=[],this.billsSt="loading",this.createOpen=!1,this.tabRow=new nr(this,"area"),this.flash="",this.loaded="",this.gapActions={draft:async t=>Z(F.bill((await w().createBill(this.accountId,{kind:"range",...t})).id)),giveUp:(t,e)=>w().giveDaysUp(this.accountId,t,e),takeBack:t=>w().takeDaysBack(this.accountId,t)}}willUpdate(t){t.has("accountId")&&this.accountId&&this.loaded!==this.accountId&&(this.loaded=this.accountId,this.load()),(t.has("tab")||t.has("accountId"))&&this.accountId&&(this.tab==="history"&&this.loadHistory(),this.tab==="bills"&&this.loadBills())}async load(){this.st="loading";try{this.flash=or(),this.status=await w().accountStatus(this.accountId),this.st="ready"}catch(t){this.err=B(t),this.st="error"}}async loadHistory(){this.histSt="loading";try{this.hist=await w().accountHistory(this.accountId,this.histMonths),this.histSt=this.hist.rows.some(t=>t.kwh!==null)||Hs(this.hist.comparison)?"ready":"empty"}catch{this.histSt="error"}}async loadBills(){this.billsSt="loading";try{this.bills=(await w().listBills({account_id:this.accountId})).items,this.billsSt=this.bills.length?"ready":"empty"}catch{this.billsSt="error"}}head(t){const s=this.status?.account;return n`<div class="row"><a class="btn ghost sm" href=${R.accounts()} data-back>${a("→ חשבונות")}</a></div>
      <div class="row">
        <div><b class="h2" data-account-name>${s?.name??""}</b>
          <div class="mut">${s?n`${t.bills&&s.customer?n`<a data-content class="lnk" href=${R.customer(s.customer.id)}>${s.customer.name}</a>`:ae(s)} · ${Ms(s.period_months,s.period_anchor_day,s.period_anchor_month)}`:""}</div></div>
        <span class="sp"></span>
        ${t.bills&&s?n`<sw-button variant="primary" data-create-bill @click=${()=>this.createOpen=!0}>${a("הפקת חיוב")}</sw-button>`:d}
        ${t.keeps&&s?n`<a class="btn" data-edit-account href=${R.account(s.id,"edit")}>${a("עריכה")}</a>`:d}
      </div>
      ${this.tabRow.row({section:"infra.electricity.account",label:a("חלקי החשבון"),at:this.tab,items:yi.filter(i=>i.id!=="bills"||t.bills).map(i=>({...i,href:R.account(this.accountId,i.id==="status"?"":i.id),attrs:{"data-tab":i.id}}))})}`}render(){const t=j();return t.accounts?this.tab==="bills"&&!t.bills?n`<div class="page" data-elec="account" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לחיובים"))}</div>`:this.st==="loading"?n`<div class="page" data-elec="account" data-state="loading">${gt(5)}</div>`:this.st==="error"||!this.status?n`<div class="page" data-elec="account" data-state="error"><div class="row"><a class="btn ghost sm" href=${R.accounts()}>${a("→ חשבונות")}</a></div>${C("error","warning",this.err||a("לא ניתן לטעון את החשבון"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`:n`<div class="page" data-elec="account" data-state="ready" data-tab-now=${this.tab}>
      ${this.head(t)}
      ${this.flash?z("warn",this.flash):d}
      ${this.tab==="status"?this.renderStatus(this.status,t):this.tab==="history"?this.renderHistory(t):this.renderBills()}
      <elec-bill-create .account=${this.status.account} ?open=${this.createOpen} @close=${()=>this.createOpen=!1}></elec-bill-create>
    </div>`:n`<div class="page" data-elec="account" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לצפות בחשבון"))}</div>`}meterColumns(t,e){return[{key:"name",label:a("מונה"),render:s=>n`${lt()?.name(s.meter_id,s.name,t.account.id)??n`<b>${s.name}</b>`}${s.stale?n` <span class="chip" data-tone="warn">${a("לא מדווח")}</span>`:d}`,foot:()=>a("סה״כ לחיוב")},...lt()?.hasPower(t.rows.map(s=>s.meter_id))?[{key:"now",label:lt()?.powerTitle??"",kind:"num",render:s=>lt()?.power(s.meter_id)??d}]:[],...e?[{key:"start",label:a("קריאה בתחילת התקופה"),kind:"num",render:s=>Gt(s.start)},{key:"end",label:a("קריאה נוכחית"),kind:"num",render:s=>Gt(s.end)}]:[],{key:"kwh",label:a("צריכה"),kind:"num",render:s=>M(s.kwh)},{key:"factor",label:a("חלק"),kind:"num",render:s=>String(s.factor)},{key:"part",label:a("לחיוב (קוט״ש)"),kind:"num",render:s=>n`<b>${M(s.part)}</b>`,foot:()=>se(t.kwh)}]}historyColumns(t,e,s){const i=[{key:"label",label:a("תקופה"),render:r=>b(r.label)},{key:"kwh",label:a("קוט״ש"),kind:"num",render:r=>n`${e(r)}`},{key:"change",label:a("שינוי"),kind:"num",render:r=>s(r)}];return t&&i.push({key:"amount",label:a("סכום"),kind:"num",render:r=>r.amount!==void 0?M(r.amount)+" ₪":""},{key:"bill",label:a("חיוב"),kind:"status",render:r=>r.bill?n`<a data-content class="lnk num" href=${R.bill(r.bill.id)}>${r.bill.number}</a> ${js(r.bill.state)}`:n`<span class="mut">-</span>`}),i}gaps(t,e,s){return n`<bill-gaps .gaps=${t.gaps} .givenUp=${t.given_up} .actions=${e.bills?this.gapActions:null} ?settles=${e.settles} ?settled=${s}
      @changed=${i=>this.status={...t,gaps:i.detail.billing_gaps,given_up:i.detail.days_given_up}}></bill-gaps>`}renderStatus(t,e){const s=t.rows.some(p=>p.start!==null),i=t.customer,r=t.rows,o=t.period,l=o?n`<div class="tile"><div class="k">${a("יום")} ${b(o.day)} ${a("מתוך")} ${b(o.days)}</div><div class="prog" style="margin-block-start:14px" role="progressbar" aria-valuenow=${o.day} aria-valuemin="0" aria-valuemax=${o.days}><i style="inline-size:${Math.round(o.day/o.days*100)}%"></i></div></div>`:n`<div class="tile" data-no-period><div class="k">${a("תקופה")}</div><div class="v mut">${a("אין עדיין תקופה פעילה")}</div></div>`,h=n`${t.error?z("warn",t.error):d}${t.stale?z("warn",n`<b>${t.stale.meter}</b> ${a("לא מדווח")}${t.stale.since?n` ${a("מאז")} ${b(t.stale.since)}`:""}. ${a("הצריכה תיספר כשהמונה יחזור לדווח.")}`):d}
      ${t.notes.map(p=>z("warn",p.text??p.text_he))}
      ${this.gaps(t,e,!1)}
      <div class="tiles" data-elec-tiles>
        <div class="tile"><div class="k">${a("צריכה בתקופה")}</div><div class="v">${b(se(t.kwh))}<span class="u">${a("קוט״ש")}</span></div></div>
        ${l}
        <div class="tile"><div class="k">${a("צפי לסוף התקופה")}</div><div class="v">${b(Ur(t.forecast_kwh))}<span class="u">${a("קוט״ש")}</span></div></div>
        ${t.amount_so_far!==void 0?n`<div class="tile" data-tile="amount"><div class="k">${a("סכום עד כה")}</div><div class="v">${b(t.amount_so_far)}<span class="u">₪</span></div></div>`:n`<div class="tile"><div class="k">${a("ממוצע ליום")}</div><div class="v">${b(se(t.avg_per_day))}<span class="u">${a("קוט״ש")}</span></div></div>`}
      </div>
      <div class="card ${this.phone?"":"flush"}"><div class="hd"><b class="h3">${a("מונים בנוסחה")}</b><span class="sp"></span><span class="mut">${t.account.formula.sentence_he}</span></div>
        ${this.phone?n`<div class="list">${r.map(p=>n`<div class="li"><div class="grow"><div class="t1">${lt()?.name(p.meter_id,p.name,t.account.id)??p.name}${p.factor?n` <span class="mut">(${p.factor})</span>`:d}</div><div class="t2">${s&&p.start!==null?n`${b(M(p.start))} ${a("←")} ${b(Gt(p.end))}`:n`${b(M(p.kwh))} ${a("קוט״ש")}`}${lt()?.hasPower([p.meter_id])?n` · ${lt()?.power(p.meter_id)}`:d}</div></div><b class="num">${M(p.part)}</b></div>`)}</div>
            <div class="row" style="margin-block-start:10px"><b>${a("סה״כ לחיוב")}</b><span class="sp"></span><b class="num">${se(t.kwh)}</b></div>`:n`<sw-table bare static-rows class="t" data-elec-meters .columns=${this.meterColumns(t,s)} .rows=${r}></sw-table>`}
      </div>`,m=n`<div class="card"><div class="hd"><b class="h3">${a("לקוח")}</b><span class="sp"></span>${e.bills&&i?n`<a class="btn ghost sm" href=${R.customer(i.id)}>${a("כרטיס לקוח")}</a>`:d}</div>
        <dl class="kv"><dt>${a("שם")}</dt><dd>${ae(t.account)}</dd><dt>${a("מספר לקוח")}</dt><dd>${b(t.account.customer?.customer_number??Ga)}</dd>${e.bills&&i?.phone?n`<dt>${a("טלפון")}</dt><dd>${b(i.phone)}</dd>`:d}${e.bills&&i?.email?n`<dt>${a("דוא״ל")}</dt><dd>${b(i.email)}</dd>`:d}</dl></div>
      ${t.price&&e.bills?n`<div class="card" data-card="price"><div class="hd"><b class="h3">${a("מחיר")}</b></div><dl class="kv"><dt>${a("תעריף")}</dt><dd>${t.price.tariff}</dd><dt>${a("לפני מע״מ")}</dt><dd>${b(at(t.price.ex_vat)+" ₪")}</dd><dt>${a("כולל מע״מ")}</dt><dd>${b(at(t.price.inc_vat)+" ₪")}</dd><dt>${a("מע״מ")}</dt><dd>${b(t.price.vat+"%")}</dd></dl></div>`:t.account.tariff.kind==="tou"&&e.bills?n`<div class="card" data-card="price" data-kind="tou"><div class="hd"><b class="h3">${a("מחיר")}</b></div><dl class="kv"><dt>${a("תעריף")}</dt><dd>${t.account.tariff.name}</dd><dt>${a("חישוב")}</dt><dd>${a("לפי שעות (תעו״ז)")}</dd></dl></div>`:d}
      <div class="card" data-card="next"><div class="hd"><b class="h3">${a("חיוב הבא")}</b></div>${t.next?this.nextBill(t.next,t.account.auto_mode):n`<div class="mut" data-no-next>${a("אין עדיין תקופה הבאה")}</div>`}</div>`;return n`<div class="cols side-l"><div class="col">${h}${this.gaps(t,e,!0)}</div><div class="col">${m}</div></div>`}nextBill(t,e){return n`<dl class="kv"><dt>${a("תקופה")}</dt><dd>${b(N(t.from))} - ${b(N(t.to))}</dd><dt>${a("מספר צפוי")}</dt><dd>${b(t.number)}</dd>${e!=="off"?n`<dt>${e==="issue"?a("הנפקה אוטומטית"):a("טיוטה אוטומטית")}</dt><dd>${b(N(t.draft_on))}</dd>`:d}</dl>`}renderHistory(t){if(this.histSt==="loading")return gt(5);if(this.histSt==="error")return C("error","warning",a("לא ניתן לטעון את ההיסטוריה"),{label:a("נסה שוב"),run:()=>void this.loadHistory()});const e=this.hist;if(this.histSt==="empty")return C("empty","bolt",a("אין עדיין נתוני עבר לחשבון"));const s=t.bills,i=[...e.rows].reverse(),r=l=>l.kwh===null?n`<span class="mut" data-no-data>${a("אין נתונים")}</span>`:n`${b(M(l.kwh))}${l.status==="partial"?n` <span class="chip c-warn nodot" data-tone="warn" data-nodot data-partial>${a("חלקי")}</span>`:d}`,o=l=>l.change_pct!==null?(l.change_pct>0?"+":"")+l.change_pct.toFixed(1)+"%":"-";return n`<div class="card" data-elec-history><div class="hd"><b class="h3">${a("צריכה לפי תקופה")}</b><span class="sp"></span>
        <sw-segmented label=${a("טווח")} value=${String(this.histMonths)} @change=${l=>this.setMonths(Number(l.detail.value))}
        .options=${[{value:"12",label:a("12 תקופות"),attrs:{"data-months":"12"}},{value:"24",label:a("24 תקופות"),attrs:{"data-months":"24"}}]}></sw-segmented></div>
      <elec-chart .series=${e.comparison} table="details" .height=${this.phone?200:220}></elec-chart></div>
      <div class="card ${this.phone?"":"flush"}">${this.phone?n`<div class="list">${i.map(l=>n`<div class="li" data-history-row data-status=${l.status}><div class="grow"><div class="t1">${b(l.label)}</div><div class="t2">${r(l)}${l.kwh!==null?n` ${a("קוט״ש")}`:""}${l.change_pct!==null?n` · ${b(o(l))}`:d}</div></div>${s&&l.amount!==void 0?n`<b class="num">${M(l.amount)} ₪</b>`:d}</div>`)}</div>`:n`<sw-table bare static-rows class="t" data-elec-history-table .columns=${this.historyColumns(s,r,o)} .rows=${i}
            .rowAttrs=${l=>({"data-history-row":!0,"data-status":String(l.status)})}></sw-table>`}</div>`}setMonths(t){this.histMonths=t,this.loadHistory()}renderBills(){return this.billsSt==="loading"?gt(4):this.billsSt==="error"?C("error","warning",a("לא ניתן לטעון את החיובים"),{label:a("נסה שוב"),run:()=>void this.loadBills()}):this.billsSt==="empty"?C("empty","bolt",a("אין חיובים לחשבון הזה"),{label:a("הפקת חיוב"),primary:!0,run:()=>this.createOpen=!0}):Us(this.bills,{phone:this.phone,compact:!0})}};_t([k()],mt.prototype,"accountId",2);_t([k()],mt.prototype,"tab",2);_t([c()],mt.prototype,"st",2);_t([c()],mt.prototype,"err",2);_t([c()],mt.prototype,"status",2);_t([c()],mt.prototype,"hist",2);_t([c()],mt.prototype,"histMonths",2);_t([c()],mt.prototype,"histSt",2);_t([c()],mt.prototype,"bills",2);_t([c()],mt.prototype,"billsSt",2);_t([c()],mt.prototype,"createOpen",2);_t([c()],mt.prototype,"flash",2);mt=_t([L("elec-account-page")],mt);var Tn=Object.defineProperty,Dn=Object.getOwnPropertyDescriptor,kt=(t,e,s,i)=>{for(var r=i>1?void 0:i?Dn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Tn(e,s,r),r};function In(t){return[{key:"name",label:a("מונה"),render:e=>e.name,foot:()=>a("צריכת החשבון")},{key:"kwh",label:a("צריכה (קוט״ש)"),kind:"num",render:e=>M(e.kwh),foot:()=>n`<span part=${t.negative?"bad":d} data-formula-result>${M(t.result_kwh??0)}</span>`}]}let dt=class extends vt{constructor(){super(...arguments),this.meters=[],this.tokens=[],this.preset="custom",this.mode="builder",this.text="",this.textIssues=[],this.selected=-1,this.menu=!1,this.mainId="",this.pctVal="30",this.preview=null,this.previewErr="",this.skin=new Ut(this),this.seq=0,this.timer=0,this.lastKey="",this.nameOf=t=>this.meters.find(e=>e.id===t)?.name??t,this.idOf=t=>this.meters.find(e=>e.name.trim()===t.trim())?.id??null,this.lastOf=t=>this.meters.find(e=>e.id===t)?.last_period_kwh??null}willUpdate(t){t.has("meters")&&!this.mainId&&(this.mainId=this.meters[0]?.id??""),t.has("tokens")&&this.tokens.length&&(this.preset=ta(this.tokens,this.meters.map(e=>e.id)))}updated(t){t.has("tokens")&&(this.selected=Math.min(this.selected,this.tokens.length-1),this.mode==="text"&&!this.textIssues.length&&(this.text=ea(this.tokens,this.nameOf)),this.scheduleCheck())}parse(){return Ss(this.tokens)}emit(t,e=this.preset){this.preset=e,this.tokens=t,this.selected=-1;const s=Ss(t),i={tokens:t,ast:s.ast,valid:!s.issues.length&&!!s.ast,preset:e};this.dispatchEvent(new CustomEvent("change",{detail:i,bubbles:!0,composed:!0}))}edit(t){this.emit(t,ta(t,this.meters.map(e=>e.id)))}scheduleCheck(){window.clearTimeout(this.timer);const t=this.parse(),e=JSON.stringify(t.ast);if(!t.ast||t.issues.length){this.preview=null,this.previewErr="",this.lastKey="";return}if(e===this.lastKey){this.emitChecked();return}this.timer=window.setTimeout(()=>void this.runCheck(t.ast,e),150)}async runCheck(t,e){const s=++this.seq;try{const i=await w().checkFormula(t);if(s!==this.seq)return;this.lastKey=e,this.preview=i,this.previewErr=""}catch(i){if(s!==this.seq)return;this.preview=null,this.previewErr=B(i)}this.emitChecked()}emitChecked(){const t=!!this.preview&&!this.preview.negative&&!this.previewErr;this.dispatchEvent(new CustomEvent("checked",{detail:{ok:t,result:this.preview?.result_kwh??null,negative:this.preview?.negative??!1,error:this.previewErr},bubbles:!0,composed:!0}))}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.timer)}applyPreset(t){const e=this.meters.map(i=>i.id);if(t==="custom"){this.preset="custom";return}const s=t==="pct"?Ps("pct",[this.mainId||e[0]],{pct:this.pctVal}):Ps(t,e,{main:this.mainId});this.emit(s,t)}add(t){const e=[...this.tokens],s=this.selected>=0?this.selected+1:e.length;e.splice(s,0,t),this.edit(e),this.selected=s}addMeter(t){this.menu=!1,this.add({t:"m",id:t})}addOp(t){this.add({t:"op",v:t})}togglePercent(){const t=this.selected>=0?this.selected:this.tokens.length-1,e=this.tokens[t];if(e?.t!=="n")return;const s=[...this.tokens];s[t]={...e,pct:!e.pct},this.edit(s),this.selected=t}backspace(){const t=[...this.tokens],e=this.selected>=0?this.selected:t.length-1;e<0||(t.splice(e,1),this.edit(t),this.selected=Math.min(e-1,t.length-1))}addNumber(t,e){this.add({t:"n",v:t,pct:e})}setMode(t){t!==this.mode&&(t==="text"?(this.text=ea(this.tokens,this.nameOf),this.textIssues=[]):this.textIssues.length&&(this.textIssues=[]),this.mode=t)}onText(t){this.text=t.target.value;const e=_r(this.text,this.idOf);if(this.textIssues=e.issues,!e.issues.length)this.edit(e.toks);else{const s={tokens:this.tokens,ast:null,valid:!1,preset:this.preset};this.dispatchEvent(new CustomEvent("change",{detail:s,bubbles:!0,composed:!0}))}}tok(t,e,s){const i=`tok ${t.t==="m"?"m":t.t==="op"?"op":"k"} ${s.has(e)?"bad":""} ${this.selected===e?"sel":""}`,r=()=>this.selected=this.selected===e?-1:e;if(t.t==="m"){const o=this.lastOf(t.id);return n`<button type="button" class=${i} data-tok="meter" aria-pressed=${this.selected===e} @click=${r}>${this.nameOf(t.id)}${o!==null?n`<small class="num">${M(o)}</small>`:d}</button>`}return t.t==="op"?n`<button type="button" class=${i} data-tok="op" aria-pressed=${this.selected===e} aria-label=${t.v==="*"?a("כפל"):t.v==="-"?a("מינוס"):t.v==="+"?a("פלוס"):t.v==="/"?a("חילוק"):t.v} @click=${r}>${t.v==="*"?"×":t.v==="-"?"−":t.v==="/"?"÷":t.v}</button>`:n`<button type="button" class=${i} data-tok="num" aria-pressed=${this.selected===e} @click=${r}><span class="num">${t.v}${t.pct?"%":""}</span></button>`}render(){const t=this.parse(),e=new Set(t.issues.map(p=>p.at).filter(p=>p>=0)),s=this.preview,i=!!s?.negative,r=this.mode==="text"&&this.textIssues.length?this.textIssues.map(p=>p.message):t.issues.map(p=>p.message),o=r.length||i||this.previewErr,l=!r.length&&!i&&!this.previewErr&&!!t.ast&&!!s,h=this.tokens.length?kr(this.tokens,this.nameOf):"",m=t.warnings;return n`<div data-elec="formula-editor" data-formula-state=${o?"error":l?"ok":"pending"} data-preset=${this.preset}>
      <div class="presets" role="group" aria-label=${a("תבנית נוסחה")}>
        ${xr.map(p=>n`<button type="button" class="preset" data-preset-btn=${p.id} aria-pressed=${this.preset===p.id} @click=${()=>this.applyPreset(p.id)}><b>${p.label}</b><span>${p.hint}</span></button>`)}
      </div>
      ${this.preset==="mainsub"||this.preset==="pct"?n`<div class="row">
            <div class="fld" style="min-inline-size:200px"><label for="main">${this.preset==="pct"?a("מונה"):a("מונה ראשי")}</label>
              <select id="main" data-preset-main @change=${p=>{this.mainId=p.target.value,this.applyPreset(this.preset)}}>
                ${this.meters.map(p=>n`<option value=${p.id} ?selected=${p.id===this.mainId}>${p.name}</option>`)}
              </select></div>
            ${this.preset==="pct"?n`<div class="fld" style="inline-size:120px"><label for="pct">${a("אחוז")}</label><input id="pct" class="ltr" data-preset-pct inputmode="decimal" .value=${this.pctVal} @input=${p=>{this.pctVal=p.target.value,Number(this.pctVal)>0&&this.applyPreset("pct")}} /></div>`:d}
          </div>`:d}
      <div class="row"><b class="h3">${a("הנוסחה")}</b><span class="sp"></span>
        <sw-segmented label=${a("מצב עריכה")} value=${this.mode} @change=${p=>{p.stopPropagation(),this.setMode(p.detail.value)}}
        .options=${[{value:"builder",label:a("בונה"),attrs:{"data-mode":"builder"}},{value:"text",label:a("טקסט"),attrs:{"data-mode":"text"}}]}></sw-segmented>
      </div>
      ${this.mode==="text"?n`<textarea class="code ${this.textIssues.length?"err":""}" data-text aria-label=${a("נוסחה בטקסט")} dir="ltr" spellcheck="false" .value=${this.text} @input=${this.onText}></textarea>
            <div class="mut">${a("שמות מונים בסוגריים מרובעים. פעולות: + − × ( ) ומספרים או אחוזים.")}</div>`:n`<div class="expr ${r.length||i?"err":""}" data-expr>
              ${this.tokens.length?this.tokens.map((p,v)=>this.tok(p,v,e)):n`<span class="mut">${a("הוסיפו מונה או בחרו תבנית")}</span>`}
            </div>
            <div class="pal">
              <button type="button" class="btn" data-add-meter aria-expanded=${this.menu} aria-haspopup="listbox" @click=${()=>this.menu=!this.menu}>${a("+ מונה")} ▾</button>
              ${["+","-","*"].map(p=>n`<button type="button" class="btn" data-op=${p} aria-label=${p==="+"?a("פלוס"):p==="-"?a("מינוס"):a("כפל")} @click=${()=>this.addOp(p)}>${p==="*"?"×":p==="-"?"−":p}</button>`)}
              <button type="button" class="btn" data-op="percent" aria-label=${a("אחוז")} @click=${()=>this.togglePercent()}>%</button>
              <button type="button" class="btn" data-op="(" aria-label=${a("סוגר פותח")} @click=${()=>this.addOp("(")}>(</button>
              <button type="button" class="btn" data-op=")" aria-label=${a("סוגר סוגר")} @click=${()=>this.addOp(")")}>)</button>
              <sw-button data-number-btn @click=${()=>this.dispatchEvent(new CustomEvent("number-request",{bubbles:!0,composed:!0}))}>${a("מספר")}</sw-button>
              <span class="sp"></span>
              <sw-button variant="ghost" data-backspace @click=${()=>this.backspace()}>⌫ ${a("מחיקה")}</sw-button>
            </div>
            ${this.menu?n`<div class="menu" role="listbox" data-meter-menu>${this.meters.map(p=>n`<button type="button" role="option" data-meter-option=${p.id} @click=${()=>this.addMeter(p.id)}><span>${p.name}</span>${p.last_period_kwh!==null?n`<span class="mut num">${M(p.last_period_kwh)}</span>`:d}</button>`)}</div>`:d}`}
      ${h?n`<div class="mut" data-sentence>${h}</div>`:d}
      ${r.map(p=>z("err",p))}
      ${m.map(p=>z("warn",p))}
      ${i&&s?z("err",n`${a("התוצאה שלילית בתקופה האחרונה")} (${b(M(s.result_kwh??0))} ${a("קוט״ש")}). ${a("בדקו את הסימנים בנוסחה.")}`):d}
      ${this.previewErr?z("err",this.previewErr):d}
      ${l?z("ok",a("הנוסחה תקינה")):d}
      ${s&&!r.length?this.renderPreview(s):d}
    </div>`}renderPreview(t){return n`<div class="card soft" data-formula-preview>
      <div class="hd"><b class="h3">${a("בדיקה על {period}",{period:t.period_from?`${N(t.period_from)} - ${N(t.period_to)}`:a("התקופה האחרונה")})}</b></div>
      <sw-table bare static-rows class="t" .columns=${In(t)} .rows=${t.rows}></sw-table>
    </div>`}};dt.styles=[yt,W`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      textarea.code {
        min-block-size: 76px;
        font-size: var(--sw-fs-lg);
      }
    `];kt([k({attribute:!1})],dt.prototype,"meters",2);kt([k({attribute:!1})],dt.prototype,"tokens",2);kt([c()],dt.prototype,"preset",2);kt([c()],dt.prototype,"mode",2);kt([c()],dt.prototype,"text",2);kt([c()],dt.prototype,"textIssues",2);kt([c()],dt.prototype,"selected",2);kt([c()],dt.prototype,"menu",2);kt([c()],dt.prototype,"mainId",2);kt([c()],dt.prototype,"pctVal",2);kt([c()],dt.prototype,"preview",2);kt([c()],dt.prototype,"previewErr",2);dt=kt([L("elec-formula-editor")],dt);function bt(t){const e=(t.device_name??"").trim(),s=(t.entity_name??"").trim()||t.name;return t.name&&t.name!==s&&t.name!==e?{primary:t.name,secondary:[...new Set([e,s].filter(r=>r&&r!==t.name))].join(" · ")}:{primary:e||s,secondary:e&&s!==e?s:""}}function si(t){return[t.name,t.device_name,t.entity_name].filter(Boolean).join(" ").toLowerCase()}const wa=120;function Ce(t,e){const s=t.trim(),i=s.toLocaleLowerCase(),r=!!s&&e.some(o=>o.trim().toLocaleLowerCase()===i);return s?s.length>wa?{name:s,error:a("השם ארוך מדי (עד {max} תווים)",{max:wa}),duplicate:r}:r?{name:s,error:ai,duplicate:r}:{name:s,error:"",duplicate:r}:{name:s,error:a("צריך להזין שם למונה"),duplicate:!1}}const ai=a("קיים כבר מונה בשם הזה, לא ניתן להקים שני מונים באותו שם"),Rn=a("השם החדש יופיע במסמכים חדשים. חשבוניות שכבר הונפקו לא ישתנו.");var Ln=Object.defineProperty,jn=Object.getOwnPropertyDescriptor,Pt=(t,e,s,i)=>{for(var r=i>1?void 0:i?jn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Ln(e,s,r),r};let ft=class extends vt{constructor(){super(...arguments),this.bubbleSkin=new Ut(this),this.mode="register",this.multi=!0,this.sensors=!1,this.selected=[],this.meters=null,this.q="",this.area="",this.items=[],this.phase="loading",this.error="",this.rejected=null,this.timer=0,this.seq=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}updated(t){t.has("meters")&&t.get("meters")!==void 0&&this.mode==="choose"&&this.load()}async load(){const t=++this.seq;this.phase="loading";try{const e=this.mode==="choose"?await this.loadChoose():this.fromCandidates(await Ks(this.q,this.area||void 0));if(t!==this.seq)return;this.items=e,this.phase="ready"}catch(e){if(t!==this.seq)return;this.error=tt(e),this.phase="error"}}async loadChoose(){const[t,e]=await Promise.all([this.meters?Promise.resolve(this.meters):Qe(),this.sensors?Ks("").catch(()=>[]):Promise.resolve([])]);return[...this.fromMeters(t),...this.fromSensors(e)]}fromCandidates(t){return t.map(e=>({id:e.entity_id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:e.value??"",verdict:e.already_added?"added":e.verdict,message:e.already_added?"":os(e),sensor:!1}))}fromMeters(t){return t.map(e=>({id:e.id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:e.reading_kwh===null?"":`${H(e.reading_kwh)} kWh`,verdict:e.status==="reporting"?"ok":"warn",message:e.status==="stale"?a("המונה לא מדווח כרגע"):e.status==="paused"?a("המונה מושהה"):"",sensor:!1,tag:e.status==="stale"?a("לא מדווח"):e.status==="paused"?a("מושהה"):void 0}))}fromSensors(t){return t.filter(e=>e.verdict!=="ok"&&!e.already_added).map(e=>({id:e.entity_id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:e.value??"",verdict:e.verdict==="warn"?"warn":"rejected",message:e.verdict==="warn"?`${os(e)} ${a("צריך להוסיף אותו קודם במסך המונים.")}`:os(e),sensor:!0}))}listed(){if(this.phase!=="ready")return[];if(this.mode!=="choose")return this.items;const t=this.q.trim().toLowerCase();return this.items.filter(e=>(!this.area||e.area===this.area)&&(!t||si({name:e.name,device_name:e.device,entity_name:e.entity}).includes(t)||e.area.toLowerCase().includes(t)))}onSearch(t){this.q=t.target.value,this.mode!=="choose"&&(window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.load(),250))}onArea(t){this.area=t.target.value,this.mode!=="choose"&&this.load()}off(t){return t.sensor||t.verdict==="rejected"||t.verdict==="added"}toggle(t){if(this.off(t)){this.rejected=t.verdict==="added"?null:t;return}this.rejected=null;const e=this.selected.includes(t.id),s=this.multi?e?this.selected.filter(r=>r!==t.id):[...this.selected,t.id]:e?[]:[t.id];this.selected=s;const i={};for(const r of s){const o=this.items.find(l=>l.id===r);o&&(i[r]=bt({name:o.name,device_name:o.device,entity_name:o.entity}).primary)}this.dispatchEvent(new CustomEvent("change",{detail:{selected:s,names:i},bubbles:!0,composed:!0}))}chip(t){return t.verdict==="ok"?n`<span class="chip c-ok" data-verdict="ok">${a("מתאים")}</span>`:t.verdict==="warn"?n`<span class="chip c-warn" data-verdict="warn">${t.tag??a("אזהרה")}</span>`:t.verdict==="added"?n`<span class="chip c-acc" data-verdict="added">${a("נוסף")}</span>`:n`<span class="chip c-err" data-verdict="rejected">${a("לא מתאים")}</span>`}render(){const t=this.mode==="choose",e=[...new Set(this.items.map(i=>i.area).filter(Boolean))],s=this.listed();return n`
      <div class="head">
        <label class="inp">
          <sw-icon name="search" size="16"></sw-icon>
          <input type="search" data-picker-search placeholder=${t?a("חיפוש מונה לפי שם"):a("חיפוש לפי שם")} aria-label=${t?a("חיפוש מונה לפי שם"):a("חיפוש לפי שם")} .value=${this.q} @input=${this.onSearch} />
        </label>
        <label class="inp">
          <select data-picker-area aria-label=${a("אזור")} @change=${this.onArea}>
            <option value="" ?selected=${!this.area}>${a("כל האזורים")}</option>
            ${[...new Set([...e,this.area].filter(Boolean))].map(i=>n`<option value=${i} ?selected=${i===this.area}>${i}</option>`)}
          </select>
        </label>
      </div>
      ${this.rejected?n`<div class="alert err" role="alert" data-picker-reject><span class="x" aria-hidden="true">!</span><div><b>${bt({name:this.rejected.name,device_name:this.rejected.device,entity_name:this.rejected.entity}).primary}</b> ${a("לא נבחר.")} ${this.rejected.message}</div></div>`:d}
      ${this.phase==="loading"?n`<sw-state-panel state="loading" compact></sw-state-panel>`:d}
      ${this.phase==="error"?n`<sw-state-panel state="error" compact heading=${t?a("לא ניתן לטעון את המונים"):a("לא ניתן לטעון את החיישנים")} hint=${this.error} actionLabel=${a("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`:d}
      ${this.phase==="ready"&&!s.length?n`<sw-state-panel icon="bolt" state="empty" compact data-no-match heading=${t?this.items.length?a("לא נמצא מונה בשם הזה"):a("אין מונים עדיין"):a("לא נמצאו חיישנים")}></sw-state-panel>`:d}
      ${s.length?n`<div class="list scroll" role="listbox" aria-multiselectable=${this.multi?"true":"false"} aria-label=${t?a("מונים"):a("חיישנים")} data-picker-list>
            ${s.map(i=>{const r=this.selected.includes(i.id),o=this.off(i),l=bt({name:i.name,device_name:i.device,entity_name:i.entity});return n`<button type="button" class="li pick ${r?"sel":""} ${o?"dis":""} ${this.rejected?.id===i.id?"flag":""}" role="option" aria-selected=${r?"true":"false"} aria-disabled=${o?"true":"false"} data-picker-item=${i.id} data-verdict=${i.verdict} ?data-sensor=${i.sensor} @click=${()=>this.toggle(i)}>
                <span class="check ${r?"on":""} ${o?"dis":""}">${r?n`<sw-icon name="check" size="14"></sw-icon>`:d}</span>
                <span class="grow">
                  <div class="t1" data-picker-name>${l.primary}</div>
                  ${l.secondary?n`<div class="t2 ent" data-picker-entity title=${a("שם הישות")}>${l.secondary}</div>`:d}
                  <div class="t2">${i.area}${i.area&&i.value?" · ":""}<span class="num">${i.value}</span></div>
                  ${i.message&&(i.verdict==="warn"||i.verdict==="rejected")?n`<div class="t2 wrap" style="color:${i.verdict==="warn"?"var(--sw-warning-text)":"var(--sw-danger-text)"}">${i.message}</div>`:d}
                </span>
                ${this.chip(i)}
              </button>`})}
          </div>`:d}
    `}};ft.styles=[yt,W`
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
    `];Pt([k()],ft.prototype,"mode",2);Pt([k({type:Boolean})],ft.prototype,"multi",2);Pt([k({type:Boolean})],ft.prototype,"sensors",2);Pt([k({attribute:!1})],ft.prototype,"selected",2);Pt([k({attribute:!1})],ft.prototype,"meters",2);Pt([c()],ft.prototype,"q",2);Pt([c()],ft.prototype,"area",2);Pt([c()],ft.prototype,"items",2);Pt([c()],ft.prototype,"phase",2);Pt([c()],ft.prototype,"error",2);Pt([c()],ft.prototype,"rejected",2);ft=Pt([L("elec-meter-picker")],ft);var An=Object.defineProperty,Bn=Object.getOwnPropertyDescriptor,P=(t,e,s,i)=>{for(var r=i>1?void 0:i?Bn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&An(e,s,r),r};const $s=[a("בחירת מונים"),a("נוסחת החשבון"),a("מחיר ומע״מ"),a("תקופת חיוב"),a("כרטיס לקוח"),a("סיכום והפקה")],Fn=/^[^\s@]+@[^\s@]+\.[^\s@]+$/,ya=()=>({name:"",customer_number:"",tax_id:"",address:"",phone:"",email:"",notes:""});let S=class extends wt{constructor(){super(...arguments),this.accountId="",this.customerId="",this.loadSt="loading",this.step=1,this.reached=1,this.meters=[],this.tariffs=[],this.vat=null,this.settings=null,this.customers=[],this.nextNo="",this.meterIds=[],this.tokens=[],this.formulaValid=!1,this.formulaChecked=!1,this.tariffId="",this.tariffOpen=!1,this.tf={name:"",price:"",mode:"ex_vat",from:"",err:{},busy:!1,error:""},this.months=1,this.anchorDay=1,this.anchorMonth=1,this.firstStart="",this.custMode="new",this.custQ="",this.existingId="",this.nc=ya(),this.ncErr={},this.accName="",this.accNameErr="",this.auto="draft",this.afterSave="draft",this.saving=!1,this.saveErr="",this.sampleResult=null,this.numOpen=!1,this.numVal="",this.numPct=!0,this.numErr="",this.account=null,this.createdCustomerId="",this.draftPossible=()=>!!this.lastPeriod(),this.onFormula=t=>{this.tokens=t.detail.tokens,this.formulaValid=t.detail.valid,this.formulaChecked=!1},this.onChecked=t=>{this.formulaChecked=t.detail.ok&&this.formulaValid,this.sampleResult=t.detail.result}}get prices(){return j().prices}connectedCallback(){super.connectedCallback(),this.init()}get edit(){return!!this.accountId}async init(){this.loadSt="loading";const t=j();try{const e=w(),s=t.view&&t.prices?{meters:[],tariffs:[]}:await Er(),[i,r,o,l,h,m]=await Promise.all([t.view?Or():s.meters,t.prices?e.listTariffs():s.tariffs,t.prices?e.getVat():null,t.prices?e.getSettings().catch(()=>null):null,t.accounts?e.listCustomers().catch(()=>[]):Promise.resolve([]),e.nextCustomerNumber().catch(()=>"")]);if(this.meters=i,this.tariffs=r,this.vat=o,this.settings=l,this.customers=h,this.nextNo=m,this.nc={...ya(),customer_number:m},this.tf={...this.tf,mode:l?.default_price_mode??"ex_vat",from:Et()},this.firstStart=Et(),r.length===1&&(this.tariffId=r[0].id),h.some(p=>p.id===this.customerId)&&(this.existingId=this.customerId,this.custMode="existing"),this.edit){const p=await e.getAccount(this.accountId);this.account=p,this.meterIds=p.formula.meter_ids,this.tokens=Sr(p.formula.ast),this.formulaValid=!0,this.tariffId=p.tariff.id,this.months=p.period_months,this.anchorDay=p.period_anchor_day,this.anchorMonth=p.period_anchor_month,this.firstStart=p.first_period_start,this.auto=p.auto_mode,this.accName=p.name,this.existingId=p.customer?.id??"",this.custMode="existing",this.reached=6}this.loadSt="ready"}catch{this.loadSt="error"}}chosen(){return this.meterIds.map(t=>this.meters.find(e=>e.id===t)).filter(t=>!!t)}tariff(){return this.tariffs.find(t=>t.id===this.tariffId)}cust(){if(this.custMode==="existing"){const t=this.customers.find(e=>e.id===this.existingId)??(this.account?{name:ae(this.account),customer_number:this.account.customer?.customer_number??Ga,account_count:1}:null);return t?{name:t.name,number:t.customer_number,count:t.account_count}:{name:"",number:this.nextNo,count:0}}return{name:this.nc.name,number:this.nc.customer_number||this.nextNo,count:0}}canNext(){switch(this.step){case 1:return this.meterIds.length>0;case 2:return this.formulaValid&&this.formulaChecked;case 3:return!!this.tariffId&&(!!this.vat?.current||!this.prices);case 4:return rt(this.firstStart)&&this.anchorDay>=1&&this.anchorDay<=28;case 5:return!0;default:return!0}}goStep(t){t<1||t>6||t>this.reached||(this.step=t)}next(){this.step===5&&!this.validateStep5()||!this.canNext()||this.step>=6||(this.step===1&&this.enterFormula(),this.step+=1,this.reached=Math.max(this.reached,this.step),this.step===2&&(this.formulaChecked=!1))}enterFormula(){this.tokens.every(e=>e.t!=="m"||this.meterIds.includes(e.id))&&this.tokens.some(e=>e.t==="m")||(this.tokens=Ps("sum",this.meterIds),this.formulaValid=!0,this.formulaChecked=!1)}validateStep5(){this.ncErr={},this.accNameErr="";let t=!0;return this.accName.trim()||(this.accNameErr=a("צריך לתת שם לחשבון"),t=!1),this.edit||(this.custMode==="new"?(this.nc.name.trim()||(this.ncErr={...this.ncErr,name:a("צריך לכתוב שם ללקוח")},t=!1),this.nc.email&&!Fn.test(this.nc.email)&&(this.ncErr={...this.ncErr,email:a("כתובת דוא״ל לא תקינה")},t=!1),/^\d{1,9}$/.test(this.nc.customer_number)||(this.ncErr={...this.ncErr,customer_number:a("מספר לקוח הוא ספרות בלבד")},t=!1)):this.existingId||(t=!1)),t}async save(){if(this.saving)return;const t=this.tariff(),e=Ss(this.tokens).ast;if(!t||!e)return;this.saving=!0,this.saveErr="";const s=w();try{if(this.edit&&this.account){await s.updateAccount(this.account.id,this.account.revision,{name:this.accName.trim(),formula:{ast:e},tariff_id:this.tariffId,auto_mode:this.auto}),Z(F.account(this.account.id));return}let i=this.existingId;if(this.custMode==="new"){if(!this.createdCustomerId)try{const o={name:this.nc.name.trim(),customer_number:this.nc.customer_number,address:this.nc.address,phone:this.nc.phone,email:this.nc.email,tax_id:this.nc.tax_id,notes:this.nc.notes},l=await Gr({name:o.name,phone:o.phone,taxId:o.tax_id},h=>s.createCustomer(h?{...o,customer:h}:o));if(!l)return;this.createdCustomerId=l.id}catch(o){const l=fe(o);this.ncErr=Object.keys(l).length?l:{customer_number:B(o)},!Object.keys(l).length&&!Pr(o)&&(this.ncErr={name:B(o)}),this.step=5;return}i=this.createdCustomerId}const r=await s.createAccount({name:this.accName.trim(),customer_id:i,formula:{ast:e},tariff_id:this.tariffId,period_months:this.months,period_anchor_day:this.anchorDay,period_anchor_month:this.months===2?this.anchorMonth:1,first_period_start:this.firstStart,auto_mode:this.auto},this.draftPossible()?this.afterSave:"none");r.billError&&lr(a("החשבון נשמר, אבל לא נוצרה טיוטה: {error}",{error:r.billError})),Z(F.account(r.account.id))}catch(i){this.saveErr=B(i)}finally{this.saving=!1}}lastPeriod(){const t=Et(),e=ee(t,this.months,this.anchorDay,this.months===2?this.anchorMonth:1),s=Te(e.from,-1);return!rt(this.firstStart)||s<this.firstStart?null:{from:this.firstStart>ee(s,this.months,this.anchorDay,this.months===2?this.anchorMonth:1).from?this.firstStart:ee(s,this.months,this.anchorDay,this.months===2?this.anchorMonth:1).from,to:s}}renderStep1(){const t=this.chosen();return n`<elec-meter-picker mode="choose" multi ?sensors=${j().manage} .meters=${this.meters} .selected=${this.meterIds} data-meter-picker
        @change=${e=>this.meterIds=e.detail.selected}></elec-meter-picker>
      <div class="row" data-chosen><span class="chip c-acc nodot">${t.length===1?a("נבחרו 1 מונה"):a("נבחרו {n} מונים",{n:t.length})}</span><span class="mut">${t.map(e=>bt(e).primary).join(", ")}</span></div>`}renderStep2(){return n`<elec-formula-editor .meters=${this.chosen()} .tokens=${this.tokens} @change=${this.onFormula} @checked=${this.onChecked} @number-request=${()=>{this.numOpen=!0,this.numErr=""}}></elec-formula-editor>`}confirmNumber(){const t=this.numVal.trim().replace(",",".");if(!/^\d+(\.\d+)?$/.test(t)||Number(t)<=0){this.numErr=a("צריך להקליד מספר גדול מאפס");return}if(this.numPct&&Number(t)>1e3){this.numErr=a("האחוז גדול מדי");return}this.numOpen=!1,this.numErr="",this.renderRoot.querySelector("elec-formula-editor")?.addNumber(t,this.numPct),this.numVal=""}renderNumberDialog(){return n`<elec-dialog heading=${a("הוספת מספר")} ?open=${this.numOpen} data-number-dialog @close=${()=>this.numOpen=!1}>
      <div class="fld"><label for="numv">${a("ערך")}</label>
        <input id="numv" class="ltr ${this.numErr?"err":""}" data-number-input inputmode="decimal" .value=${this.numVal} @input=${t=>{this.numVal=t.target.value,this.numErr=""}} @keydown=${t=>t.key==="Enter"&&this.confirmNumber()} />
        ${this.numErr?n`<div class="msg" role="alert">${this.numErr}</div>`:d}</div>
      <sw-segmented label=${a("סוג")} value=${this.numPct?"pct":"num"} @change=${t=>this.numPct=t.detail.value==="pct"}
        .options=${[{value:"pct",label:a("אחוז"),attrs:{"data-number-kind":"pct"}},{value:"num",label:a("מספר"),attrs:{"data-number-kind":"num"}}]}></sw-segmented>
      <sw-button variant="primary" slot="actions" data-number-ok @click=${()=>this.confirmNumber()}>${a("הוספה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.numOpen=!1}>${a("ביטול")}</sw-button>
    </elec-dialog>`}exOf(t){const e=t.current,s=this.vat?.current?Number(this.vat.current.rate_percent)/100:0,i=e?Number(e.price):0;return e?.price_mode==="inc_vat"?{ex:i/(1+s),inc:i,vat:s}:{ex:i,inc:i*(1+s),vat:s}}renderStep3(){const t=this.tariff(),e=this.vat?.current,s=j().manage;return n`${!e&&this.prices?z("err",n`${a("לא הוגדר שיעור מע״מ.")} <a class="lnk" href=${R.settings("prices")}>${a("הגדרת שיעור מע״מ")}</a>`):d}
      ${this.tariffs.length?n`<div class="list" role="radiogroup" aria-label=${a("תעריף")} data-tariff-list>
        ${this.tariffs.map(i=>n`<label class="li ${i.id===this.tariffId?"sel":""}" data-tariff-row=${i.id}><input type="radio" name="tariff" .checked=${i.id===this.tariffId} @change=${()=>this.tariffId=i.id} /><span class="ind"></span>
          <div class="grow"><div class="t1">${i.name}</div>${i.current?n`<div class="t2">${i.current.price_mode==="inc_vat"?a("הוזן כולל מע״מ"):a("הוזן לפני מע״מ")} ${a("· בתוקף מ-")}${b(N(i.current.effective_from??""))}</div>`:d}</div>${i.kind==="tou"?n`<span class="chip c-acc nodot">${a("לפי שעות")}</span>`:i.current?n`<b class="num">${at(i.current?.price??0)} ₪</b>`:d}</label>`)}</div>
        ${s?n`<div class="row"><sw-button variant="ghost" size="sm" data-new-tariff @click=${()=>this.tariffOpen=!0}>${a("+ תעריף חדש")}</sw-button></div>`:d}`:C("empty","bolt",a("אין תעריפים עדיין"),s?{label:a("+ תעריף חדש"),primary:!0,run:()=>this.tariffOpen=!0}:void 0)}
      ${t&&e?this.priceCard(t):d}`}priceCard(t){if(t.kind==="tou"){const r=t.current?.definition;return n`<div class="card soft" data-price-card data-kind="tou"><dl class="kv"><dt>${a("תעריף")}</dt><dd>${a("לפי שעות (תעו״ז)")}${r?n`: ${r.bands.map(o=>Q("bands",o,t.current?.names_en)).join(" / ")}, ${r.seasons.map(o=>Q("seasons",o,t.current?.names_en)).join(" / ")}`:d}</dd>
        <dt>${a("מע״מ")}</dt><dd>${b(na(this.vat?.current?.rate_percent??0))} <span class="mut">${a("(מההגדרות)")}</span></dd></dl>
        <div class="mut" style="margin-block-start:8px">${a("הסכום מחושב לפי שעות הצריכה בפועל, בכל פס ועונה במחיר שלהם.")}</div></div>`}const e=this.exOf(t),s=this.sampleKwh(),i=t.current?.price_mode==="inc_vat"?Nt(s*e.inc):Nt(Nt(s*e.ex)+Nt(Nt(s*e.ex)*e.vat));return n`<div class="card soft" data-price-card><dl class="kv"><dt>${a("מחיר לקוט״ש לפני מע״מ")}</dt><dd>${b(at(e.ex)+" ₪")}</dd><dt>${a("מע״מ")}</dt><dd>${b(na(this.vat?.current?.rate_percent??0))} <span class="mut">${a("(מההגדרות)")}</span></dd><dt>${a("מחיר לקוט״ש כולל מע״מ")}</dt><dd>${b(at(e.inc)+" ₪")}</dd>
      ${s?n`<dt>${a("לדוגמה,")} ${Ne(Te(ee(Et(),1,1,1).from,-1))}</dt><dd>${b(M(s))} ${a("קוט״ש =")} ${b(M(i)+" ₪")}</dd>`:d}</dl></div>`}sampleKwh(){return this.sampleResult!==null&&this.sampleResult>0?this.sampleResult:0}periodColumns(t){return[{key:"period",label:a("תקופה"),render:e=>n`<span class="num">${Dt(e.from,e.to)}</span>`},{key:"number",label:a("מספר חיוב"),render:e=>n`<span class="num">${oa(e.to,t,"")}</span>`}]}renderStep4(){const t=this.months===2?this.anchorMonth:1,e=rt(this.firstStart)?Vr(this.firstStart,this.months,this.anchorDay,t,"",3):[],s=this.cust(),i=this.anchorDay<1||this.anchorDay>28;return n`<div class="form">
        <div class="fld"><span class="lbl" id="len">${a("אורך תקופה")}</span><sw-segmented label=${a("אורך תקופה")} ?disabled=${this.edit} value=${String(this.months)} @change=${r=>this.months=Number(r.detail.value)}
        .options=${[{value:"1",label:a("חודשית"),attrs:{"data-months":"1"}},{value:"2",label:a("דו-חודשית"),attrs:{"data-months":"2"}}]}></sw-segmented></div>
        ${this.months===2?n`<sw-field class="fld" label=${a("חודש פתיחת המחזור")}><select id="am" data-anchor-month ?disabled=${this.edit} @change=${r=>this.anchorMonth=Number(r.target.value)}>${Wr.map((r,o)=>n`<option value=${o+1} ?selected=${this.anchorMonth===o+1}>${r}</option>`)}</select></sw-field>`:d}
        <sw-field class="fld" label=${a("יום תחילת תקופה")} unit=${a("בחודש")}><input id="ad" class="ltr ${i?"err":""}" type="number" min="1" max="28" data-anchor-day aria-invalid=${i?"true":"false"} ?disabled=${this.edit} .value=${String(this.anchorDay)} @input=${r=>this.anchorDay=Number(r.target.value)} />
          ${i?n`<div class="msg" role="alert" slot="message">${a("היום חייב להיות בין 1 ל-28")}</div>`:d}</sw-field>
        <sw-field class="fld" label=${a("תחילת החיוב הראשון")}><input id="fs" type="date" lang=${It()} class="ltr ${rt(this.firstStart)?"":"err"}" aria-invalid=${rt(this.firstStart)?"false":"true"} data-first-start ?disabled=${this.edit} .value=${this.firstStart} @change=${r=>this.firstStart=r.target.value} />
          ${rt(this.firstStart)?d:n`<div class="msg" role="alert" slot="message">${a("צריך לבחור תאריך")}</div>`}</sw-field>
      </div>
      <div class="card flush soft"><div class="hd"><b class="h3">${a("התקופות הבאות")}</b></div>${e.length?n`<sw-table bare static-rows class="t" data-periods .columns=${this.periodColumns(s.number)} .rows=${e}></sw-table>`:n`<div class="mut" style="padding:0 16px 14px">${a("בחרו תאריך התחלה")}</div>`}</div>`}renderStep5(){const t=(r,o,l={})=>{const h=this.ncErr[r];return n`<div class="fld ${l.wide?"wide":""}"><label for="c-${r}">${o}</label>
        ${l.area?n`<textarea id="c-${r}" name=${r} .value=${this.nc[r]} placeholder=${l.ph??""} @input=${m=>this.nc={...this.nc,[r]:m.target.value}}></textarea>`:n`<input id="c-${r}" name=${r} class="${l.ltr?"ltr":""} ${h?"err":""}" aria-invalid=${h?"true":"false"} placeholder=${l.ph??""} .value=${this.nc[r]} @input=${m=>{this.nc={...this.nc,[r]:m.target.value},this.ncErr[r]&&(this.ncErr={...this.ncErr,[r]:""})}} />`}
        ${h?n`<div class="msg" role="alert" data-field-error=${r}>${h}</div>`:d}</div>`},e=this.customers.find(r=>r.id===this.existingId),s=this.custQ.trim(),i=this.customers.filter(r=>!s||r.name.includes(s)||r.customer_number.includes(s));return n`${this.edit?z("info",n`${a("הלקוח של חשבון קיים לא משתנה כאן.")} <b>${this.account?ae(this.account):""}</b>`):n`<sw-segmented label=${a("לקוח")} style="align-self:flex-start" value=${this.custMode} @change=${r=>this.custMode=r.detail.value}
        .options=${[{value:"new",label:a("לקוח חדש"),attrs:{"data-cust-mode":"new"}},{value:"existing",label:a("לקוח קיים"),attrs:{"data-cust-mode":"existing"}}]}></sw-segmented>`}
      ${this.edit?d:this.custMode==="existing"?n`<input type="search" data-cust-search style="max-inline-size:none" aria-label=${a("חיפוש לקוח")} placeholder=${a("חיפוש לקוח")} .value=${this.custQ} @input=${r=>this.custQ=r.target.value} />
            <div class="list" role="radiogroup" aria-label=${a("לקוח קיים")} data-cust-list>${i.map(r=>n`<label class="li ${r.id===this.existingId?"sel":""}" data-cust-row=${r.id}><input type="radio" name="cust" .checked=${r.id===this.existingId} @change=${()=>this.existingId=r.id} /><span class="ind"></span><div class="grow"><div class="t1">${r.name}</div><div class="t2">${a("מספר לקוח")} ${b(r.customer_number)} · ${Rs(`{n} ${a("חשבונות")}`,{n:r.account_count})}</div></div></label>`)}
              ${i.length?d:n`<div class="mut">${a("לא נמצא לקוח")}</div>`}</div>
            ${e&&e.account_count>0?z("warn",n`${e.account_count===1?a("ללקוח יש כבר 1 חשבון."):a("ללקוח יש כבר {n} חשבונות.",{n:e.account_count})} ${a("חיובים של אותו לקוח שמסתיימים באותו חודש יקבלו סיומת רצה, למשל")} <b class="num">${oa(ee(Et(),1,1,1).to,e.customer_number,"")}/2</b>.`,"i"):d}`:n`<div class="form">${t("name",a("שם הלקוח"),{wide:!0})}${t("customer_number",a("מספר לקוח"),{ltr:!0})}${t("tax_id",a("ח.פ. / ע.מ. (לא חובה)"),{ltr:!0,ph:a("לא חובה")})}${t("address",a("כתובת למשלוח החיוב"),{wide:!0})}${t("phone",a("טלפון"),{ltr:!0})}${t("email",a("דוא״ל"),{ltr:!0})}${t("notes",a("הערות"),{wide:!0,ph:a("לא חובה"),area:!0})}</div>`}
      <div class="fld"><label for="an">${a("שם החשבון")}</label><input id="an" name="account_name" data-account-name class="${this.accNameErr?"err":""}" .value=${this.accName} placeholder=${a("למשל: סטודיו אורן - קומה 1")} @input=${r=>{this.accName=r.target.value,this.accNameErr=""}} />
        ${this.accNameErr?n`<div class="msg" role="alert" data-field-error="account_name">${this.accNameErr}</div>`:d}</div>`}renderStep6(){const t=this.tariff(),e=this.cust(),s=this.sampleKwh(),i=t?this.exOf(t):null,r=this.tokens.map(p=>p.t==="m"?this.meters.find(v=>v.id===p.id)?.name??"":p.t==="n"?p.v+(p.pct?"%":""):p.v==="*"?"×":p.v==="-"?"−":p.v).join(" ").replace(/\( /g,"(").replace(/ \)/g,")"),o=this.settings?.payment_terms,l=this.lastPeriod(),h=i&&t?t.current?.price_mode==="inc_vat"?Nt(s*i.inc):Nt(Nt(s*i.ex)+Nt(Nt(s*i.ex)*i.vat)):0,m=(p,v,y,_,x,g=!1)=>n`<label class="li ${_?"sel":""} ${g?"dis":""}"><input type="radio" name=${p} data-opt=${v} .checked=${_} ?disabled=${g} @change=${x} /><span class="ind"></span><div class="grow t1">${y}</div></label>`;return n`<dl class="kv" data-summary><dt>${a("מונים")}</dt><dd>${this.chosen().map(p=>bt(p).primary).join(", ")}</dd><dt>${a("נוסחה")}</dt><dd>${r}</dd>
        <dt>${a("מחיר")}</dt><dd>${t?n`${t.name}, ${t.kind==="tou"?a("לפי שעות"):b(at(t.current?.price??0)+" ₪")} ${t.current?.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ")}, ${a("מע״מ")} ${b(this.vat?.current?.rate_percent??"")}%`:""}</dd>
        <dt>${a("תקופה")}</dt><dd>${a("{period}, מה-{day} בחודש, החל מ-",{period:this.months===1?a("חודשית"):a("דו-חודשית"),day:this.anchorDay})}${b(N(this.firstStart))}</dd>
        <dt>${a("לקוח")}</dt><dd>${e.name}, ${a("מספר")} ${b(e.number)}</dd><dt>${a("שם החשבון")}</dt><dd>${this.accName}</dd>
        <dt>${a("תנאי תשלום")}</dt><dd data-payment>${o?o.mode==="net_days"?n`${_i(o.days,a("ימים מיום ההפקה"),b)}`:n`${a("ב-")}${b(o.day_of_month)} ${a("בחודש")}`:"-"} <a class="lnk" href=${R.settings("business")}>${a("שינוי בהגדרות")}</a></dd></dl>
      ${s?n`<div class="card soft"><div class="hd"><b class="h3">${a("לפי הנתונים של התקופה האחרונה")}</b></div><div class="row"><span style="font-size:var(--sw-fs-2xl);font-weight:700">${b(M(s))}</span><span class="mut">${a("קוט״ש")}</span><span class="sp"></span>${t?.kind==="tou"?n`<span class="mut">${a("הסכום לפי שעות הצריכה")}</span>`:n`<span style="font-size:var(--sw-fs-2xl);font-weight:700">${b(M(h)+" ₪")}</span>`}</div></div>`:d}
      <div class="fld"><span class="lbl">${a("יצירה אוטומטית בסוף כל תקופה")}</span><div class="list" role="radiogroup" aria-label=${a("יצירה אוטומטית")}>
        ${["draft","issue","off"].filter(p=>p!=="issue"||j().manage||this.account?.auto_mode==="issue").map(p=>m("auto",p,Mr[p],this.auto===p,()=>this.auto=p))}</div>
        ${this.auto==="issue"?z("warn",a("החיוב יונפק ויקבל מספר בלי בדיקה שלך. אפשר לבטל או לתקן אחר כך.")):d}</div>
      ${this.edit?d:n`<div class="fld"><span class="lbl">${a("אחרי השמירה")}</span><div class="list" role="radiogroup" aria-label=${a("אחרי השמירה")}>
        ${m("after","draft",l?a("שמירה והפקת טיוטה ל{period}",{period:this.months===1?Ne(l.to):Dt(l.from,l.to)}):a("שמירה והפקת טיוטה (אין עדיין תקופה שהסתיימה)"),this.afterSave==="draft"&&!!l,()=>this.afterSave="draft",!l)}
        ${m("after","none",a("שמירה בלבד"),this.afterSave==="none"||!l,()=>this.afterSave="none")}</div></div>`}
      ${this.saveErr?z("err",this.saveErr):d}`}async saveTariff(){const t=this.tf,e={};if(t.name.trim()||(e.name=a("צריך לתת שם לתעריף")),Number(t.price)>0||(e.price=a("המחיר חייב להיות מספר גדול מאפס")),rt(t.from)||(e.from=a("צריך לבחור תאריך")),Object.keys(e).length){this.tf={...t,err:e};return}this.tf={...t,busy:!0,error:"",err:{}};try{const s=await w().createTariff({name:t.name.trim(),price:t.price,price_mode:t.mode,effective_from:t.from});this.tariffs=[...this.tariffs,s],this.tariffId=s.id,this.tariffOpen=!1,this.tf={...this.tf,name:"",price:"",busy:!1}}catch(s){this.tf={...this.tf,busy:!1,error:B(s),err:fe(s)}}}renderTariffDialog(){const t=this.tf,e=(s,i)=>this.tf={...this.tf,[s]:i,err:{...this.tf.err,[s]:""}};return n`<elec-dialog heading=${a("תעריף חדש")} ?open=${this.tariffOpen} data-tariff-dialog @close=${()=>this.tariffOpen=!1}>
      <div class="form">
        <sw-field class="fld wide" label=${a("שם התעריף")}><input id="tn" class="${t.err.name?"err":""}" aria-invalid=${t.err.name?"true":"false"} data-tariff-name .value=${t.name} @input=${s=>e("name",s.target.value)} />${t.err.name?n`<div class="msg" role="alert" slot="message">${t.err.name}</div>`:d}</sw-field>
        <sw-field class="fld" label=${a("מחיר לקוט״ש")} unit="₪"><input id="tp" class="ltr ${t.err.price?"err":""}" aria-invalid=${t.err.price?"true":"false"} data-tariff-price inputmode="decimal" .value=${t.price} @input=${s=>e("price",s.target.value)} />${t.err.price?n`<div class="msg" role="alert" slot="message">${t.err.price}</div>`:d}</sw-field>
        <div class="fld"><span class="lbl">${a("המחיר שהוזן")}</span><sw-segmented label=${a("סוג מחיר")} value=${t.mode} @change=${s=>this.tf={...t,mode:s.detail.value}}
        .options=${[{value:"ex_vat",label:a("לפני מע״מ"),attrs:{"data-tariff-mode":"ex_vat"}},{value:"inc_vat",label:a("כולל מע״מ"),attrs:{"data-tariff-mode":"inc_vat"}}]}></sw-segmented></div>
        <sw-field class="fld" label=${a("בתוקף מתאריך")}><input id="tf" type="date" lang=${It()} class="ltr ${t.err.from?"err":""}" aria-invalid=${t.err.from?"true":"false"} data-tariff-from .value=${t.from} @change=${s=>e("from",s.target.value)} />${t.err.from?n`<div class="msg" role="alert" slot="message">${t.err.from}</div>`:d}</sw-field>
      </div>
      ${t.error?z("err",t.error):d}
      <sw-button variant="primary" slot="actions" data-tariff-save ?disabled=${t.busy} @click=${()=>void this.saveTariff()}>${a("שמירה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.tariffOpen=!1}>${a("ביטול")}</sw-button>
    </elec-dialog>`}render(){if(!j().keeps)return n`<div class="page" data-elec="wizard" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לניהול חשבונות"))}</div>`;if(this.loadSt==="loading")return n`<div class="page" data-elec="wizard" data-state="loading">${gt(5)}</div>`;if(this.loadSt==="error")return n`<div class="page" data-elec="wizard" data-state="error">${C("error","warning",a("לא ניתן לטעון את האשף"),{label:a("נסה שוב"),run:()=>void this.init()})}</div>`;const e=this.step,s=[this.renderStep1,this.renderStep2,this.renderStep3,this.renderStep4,this.renderStep5,this.renderStep6][e-1].call(this),i=this.canNext();return n`<div class="page" data-elec="wizard" data-state="ready" data-step=${e}>
      <div class="row"><a class="btn ghost sm" href=${this.edit?R.account(this.accountId):R.accounts()} data-back>${this.edit?a("→ לחשבון"):a("→ חשבונות")}</a><b class="h2">${this.edit?a("עריכת חשבון"):a("חשבון חדש")}</b></div>
      <div class="wiz">
        <nav class="card steps" aria-label=${a("שלבי האשף")}>${$s.map((r,o)=>n`<button type="button" data-step-btn=${o+1} class="${o+1===e?"on":o+1<e?"done":""}" aria-current=${o+1===e?"step":"false"} ?disabled=${o+1>this.reached} @click=${()=>this.goStep(o+1)}><span class="n">${o+1<e?"✓":o+1}</span>${r}</button>`)}</nav>
        <div class="card col" style="gap:14px">
          <div class="pstep"><b>${a("שלב {n} מתוך 6",{n:e})}</b><span class="mut">${$s[e-1]}</span><div class="bar"><i style="inline-size:${e/6*100}%"></i></div></div>
          <b class="h2 hide-phone" data-step-title>${$s[e-1]}</b>
          ${s}
          <div class="wfoot">${e>1?n`<sw-button data-prev @click=${()=>this.step=e-1}>${a("הקודם")}</sw-button>`:n`<span></span>`}
            ${e<6?n`<sw-button variant="primary" data-next ?disabled=${!i} @click=${()=>this.next()}>${a("הבא")}</sw-button>`:n`<sw-button variant="primary" data-save ?disabled=${this.saving||!this.accName.trim()} @click=${()=>void this.save()}>${this.edit?a("שמירת שינויים"):this.afterSave==="draft"&&this.draftPossible()?a("שמירה והפקת טיוטה"):a("שמירה")}</sw-button>`}</div>
        </div>
      </div>
      ${this.renderTariffDialog()}${this.renderNumberDialog()}
    </div>`}};P([k()],S.prototype,"accountId",2);P([k()],S.prototype,"customerId",2);P([c()],S.prototype,"loadSt",2);P([c()],S.prototype,"step",2);P([c()],S.prototype,"reached",2);P([c()],S.prototype,"meters",2);P([c()],S.prototype,"tariffs",2);P([c()],S.prototype,"vat",2);P([c()],S.prototype,"settings",2);P([c()],S.prototype,"customers",2);P([c()],S.prototype,"nextNo",2);P([c()],S.prototype,"meterIds",2);P([c()],S.prototype,"tokens",2);P([c()],S.prototype,"formulaValid",2);P([c()],S.prototype,"formulaChecked",2);P([c()],S.prototype,"tariffId",2);P([c()],S.prototype,"tariffOpen",2);P([c()],S.prototype,"tf",2);P([c()],S.prototype,"months",2);P([c()],S.prototype,"anchorDay",2);P([c()],S.prototype,"anchorMonth",2);P([c()],S.prototype,"firstStart",2);P([c()],S.prototype,"custMode",2);P([c()],S.prototype,"custQ",2);P([c()],S.prototype,"existingId",2);P([c()],S.prototype,"nc",2);P([c()],S.prototype,"ncErr",2);P([c()],S.prototype,"accName",2);P([c()],S.prototype,"accNameErr",2);P([c()],S.prototype,"auto",2);P([c()],S.prototype,"afterSave",2);P([c()],S.prototype,"saving",2);P([c()],S.prototype,"saveErr",2);P([c()],S.prototype,"sampleResult",2);P([c()],S.prototype,"numOpen",2);P([c()],S.prototype,"numVal",2);P([c()],S.prototype,"numPct",2);P([c()],S.prototype,"numErr",2);S=P([L("elec-account-wizard")],S);var qn=Object.defineProperty,Hn=Object.getOwnPropertyDescriptor,we=(t,e,s,i)=>{for(var r=i>1?void 0:i?Hn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&qn(e,s,r),r};let re=class extends wt{constructor(){super(...arguments),this.st="loading",this.all=[],this.filter="",this.month="",this.q=""}connectedCallback(){super.connectedCallback(),j().bills&&this.load()}async load(t=!1){t||(this.st="loading");try{this.all=(await w().listBills()).items,this.st=this.all.length?"ready":"empty"}catch{this.st="error"}}render(){if(!j().bills)return n`<div class="page" data-elec="bills" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לחיובים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="bills" data-state="loading">${gt(7)}</div>`;if(this.st==="error")return n`<div class="page" data-elec="bills" data-state="error">${C("error","warning",a("לא ניתן לטעון את החיובים"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;if(this.st==="empty")return n`<div class="page" data-elec="bills" data-state="empty">${C("empty","bolt",a("אין חיובים עדיין"),{label:a("לחשבונות"),primary:!0,run:()=>Z(F.accounts())})}</div>`;const t=r=>this.all.filter(o=>o.state===r).length,e=[...new Set(this.all.map(r=>r.period.to.slice(0,7)))].sort().reverse(),s=this.q.trim(),i=this.all.filter(r=>(!this.filter||r.state===this.filter)&&(!this.month||r.period.to.startsWith(this.month))&&(!s||(r.number??"").includes(s)||r.customer.name.includes(s)||r.account_name.includes(s)));return n`<div class="page" data-elec="bills" data-state=${i.length?"ready":"filtered-empty"}>
      ${Es()?n`<resident-bills-desk kind="electricity" @resident-bills-changed=${()=>void this.load(!0)}></resident-bills-desk>`:d}
      <div class="row">
        <sw-segmented label=${a("סינון לפי מצב")} data-state-filter value=${this.filter} @change=${r=>this.filter=r.detail.value}
          .options=${[{value:"",label:a("הכול"),count:b(this.all.length),attrs:{"data-filter":""}},...Cr.map(r=>({value:r,label:zr[r],count:b(t(r)),attrs:{"data-filter":r}}))]}></sw-segmented>
        <span class="sp"></span>
        <select data-month aria-label=${a("חודש")} style="inline-size:auto" @change=${r=>this.month=r.target.value}><option value="">${a("כל החודשים")}</option>${e.map(r=>n`<option value=${r} ?selected=${r===this.month}>${Ne(`${r}-01`)}</option>`)}</select>
        <input type="search" data-search aria-label=${a("חיפוש מספר או לקוח")} placeholder=${a("חיפוש מספר או לקוח")} .value=${this.q} @input=${r=>this.q=r.target.value} />
      </div>
      ${i.length?Us(i,{phone:this.phone}):C("empty","search",a("לא נמצאו חיובים"))}
    </div>`}};we([c()],re.prototype,"st",2);we([c()],re.prototype,"all",2);we([c()],re.prototype,"filter",2);we([c()],re.prototype,"month",2);we([c()],re.prototype,"q",2);re=we([L("elec-bills-list")],re);var Un=Object.defineProperty,Vn=Object.getOwnPropertyDescriptor,ye=(t,e,s,i)=>{for(var r=i>1?void 0:i?Vn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Un(e,s,r),r};const V=t=>n`<span class="n">${t}</span>`,Kt=t=>/[\u0590-\u06ff]/.test(t)?t:n`<bdi>${t}</bdi>`,_a=t=>t?n` בשעה ${V(t)}`:d,Wn={payee:"למי משלמים",bank:"בנק",branch:"סניף",account:"חשבון בנק",link:"קישור לתשלום",phone:"טלפון לבירורים",text:""},Kn=["branch","account","link","phone"];let Xt=class extends vt{constructor(){super(...arguments),this.snapshot=null,this.watermark="",this.logo="",this.hash="",this.zoom=1}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(t=>{const e=t[0].contentRect.width-(t[0].contentRect.width<520?16:40),s=Math.max(.3,Math.min(1,e/794));Math.abs(s-this.zoom)>.005&&(this.zoom=s)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect()}render(){const t=this.snapshot;if(!t)return d;const e=t.business,s=t.totals.total,i=t.bill.due_date??t.bill.expected_due_date,r=t.lines.length>1,o=new Set(t.lines.map(g=>`${g.from}|${g.to}`)).size,l=g=>g==="interpolated"||g==="carried",h=t.meters.filter(g=>l(g.start.kind)||g.end.kind!=="reading"&&g.end.reading_kwh!==null),m=t.history.previous.filter(g=>g.kwh!==null),p=m.length?m[m.length-1].kwh:null,v=this.watermark,y=Nr(t.how_to_pay),_=g=>g.face_kwh?n`<div class="face" data-face>על המונה: ${V(Gt(g.face_kwh))}</div>`:d,x=g=>{const[D,U]=[g.start.ratio,g.end.ratio];return!D&&!U?d:n`<div class="face" data-ratio>יחס שנאי ${D&&U&&D!==U?n`${V(D)} בתחילת התקופה, ${V(U)} בסופה`:V(D||U||"")}</div>`};return n`<div class="wrap" data-elec-paper>
      <div class="box" style="zoom:${this.zoom}">
        <div class="paper" style="--acc:${e.accent_color||"#2767ed"}">
          ${v?n`<div class="wm ${v==="בוטל"?"void":""}" data-watermark>${v}</div>`:d}
          <div class="ph">
            <div>
              <h1>${t.doc.title_he}</h1>
              <div class="sub">${t.doc.subtitle_he}</div>
              <div style="margin-block-start:12px">
                <b>מספר:</b> ${V(t.bill.number??"-")}${t.bill.replaces?n` <span class="sub">(מחליף את ${V(t.bill.replaces.number)})</span>`:d}<br />
                <b>תאריך הפקה:</b> ${V(N(t.bill.issue_date??"")||"-")}
              </div>
            </div>
            <div class="biz">
              <div class="info">
                <b>${Kt(e.name)}</b><br />
                <span class="sub">${e.registration_no?n`ח.פ. ${V(e.registration_no)}<br />`:d}${Kt(e.address)}<br />${e.phone?V(e.phone):d}${e.phone&&e.email?" · ":""}${e.email?V(e.email):d}</span>
              </div>
              <div class="logo">${this.logo?n`<img src=${this.logo} alt="" />`:(e.name||"A").slice(0,2)}</div>
            </div>
          </div>
          <div class="two">
            <div class="bx"><b>לכבוד</b><br />${Kt(t.customer.name)}<br />${Kt(t.customer.address)}<br />מספר לקוח: ${V(t.customer.customer_number)}<br />חשבון: ${Kt(t.account.name)}</div>
            <div class="bx">
              <b>תקופת החיוב</b><br />מתאריך ${V(N(t.period.from))}${_a(t.period.from_time)} עד תאריך ${V(N(t.period.to))}${_a(t.period.to_time)} (${Rs("{n} ימים",{n:t.period.days})})<br />תעריף: ${t.account.tariff.name}<br />לתשלום עד: ${V(N(i??""))}
            </div>
          </div>
          <div class="big"><span>סה״כ לתשלום</span><b class="n">${M(s)} ₪</b></div>
          ${y?n`<div class="pay" data-paper-pay><b>איך משלמים</b><div>
            ${y.rows.map(g=>n`<div>${g.map(([D,U])=>n`<span class="it">${Wn[D]}: <b>${Kn.includes(D)?V(U):Kt(U)}</b></span> `)}</div>`)}
            ${y.text?n`<div class="pt">${Kt(y.text)}</div>`:d}</div></div>`:d}
          <table>
            <thead><tr><th>מונה</th><th class="r">קריאה בתחילת התקופה</th><th class="r">קריאה בסוף התקופה</th><th class="r">צריכה (קוט״ש)</th><th class="r">חלק</th><th class="r">לחיוב (קוט״ש)</th></tr></thead>
            <tbody>
              ${t.meters.map(g=>n`<tr data-meter=${g.meter_id}><td>${g.name}${x(g)}</td><td class="r" data-start-kind=${g.start.kind}>${Gt(g.start.reading_kwh)}${_(g.start)}</td><td class="r">${Gt(g.end.reading_kwh)}${_(g.end)}</td><td class="r">${M(g.consumption_kwh)}</td><td class="r">${Tr(Number(g.coefficient))}</td><td class="r">${M(g.contribution_kwh)}</td></tr>`)}
            </tbody>
          </table>
          <div class="note">נוסחת החשבון: ${t.account.formula.sentence_he}</div>
          ${h.map(g=>{const D=g.end.kind!=="reading"&&g.end.reading_kwh!==null,U=l(g.start.kind);return n`<div class="note">${g.name}: ${D?n`קריאת סוף התקופה ב-${V(qs(g.end.at,t.period.timezone))}`:""}${U&&D?"; ":""}${U?n`קריאת תחילת התקופה לפי ${Xa(g.start.kind)}`:""}.</div>`})}
          <table>
            <thead><tr><th>פירוט</th><th class="r">כמות</th><th class="r">מחיר ליחידה</th><th class="r">סכום (₪)</th></tr></thead>
            <tbody>
              ${t.lines.map(g=>n`<tr data-line=${g.band?.id??"flat"}><td>צריכת חשמל${g.band?` - ${g.band.name_he}${g.season?` (${g.season.name_he})`:""}`:""}${(g.band?o>1:r)?n` (${V(N(g.from))} - ${V(N(g.to))})`:d}</td><td class="r">${M(g.kwh)} קוט״ש</td><td class="r">${at(g.unit_price_ex_vat)} ₪</td><td class="r">${M(g.amount_ex_vat)}</td></tr>`)}
              <tr><td>סה״כ לפני מע״מ</td><td></td><td></td><td class="r">${M(t.totals.amount_ex_vat)}</td></tr>
              <tr><td>מע״מ ${V(t.totals.vat_breakdown[0]?.rate_percent??t.lines[0]?.vat_rate_percent??"")}%</td><td></td><td></td><td class="r">${M(t.totals.vat_amount)}</td></tr>
              <tr class="tot"><td>סה״כ לתשלום</td><td></td><td></td><td class="r">${M(s)} ₪</td></tr>
            </tbody>
          </table>
          <div class="note">
            ${t.totals.price_mode_note_he?n`${t.totals.price_mode_note_he}; המחיר לפני מע״מ מוצג מעוגל ל-4 ספרות. `:d}הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה${t.meters.some(g=>g.removed?.length)?", ופחות מה שהורד ממנה בגלל קפיצה שגויה":""}.${p?n` צריכה בתקופה הקודמת: ${V(M(p))} קוט״ש.`:d}
          </div>
          ${t.notes.map(g=>n`<div class="note" data-note=${g.code}>${g.text_he}</div>`)}
          ${e.footer_note?n`<div class="note"><b>הערות:</b> ${Kt(e.footer_note)}</div>`:d}
          ${Hs(t.history)?n`<div class="sec">השוואת צריכה</div><elec-chart print .series=${t.history} table="visible" .height=${190}></elec-chart>`:d}
          <div class="spacer"></div>
          <div class="foot"><span>הופק ב-SmplWise Arx</span><span>עמוד 1 מתוך 1</span><span class="n">${this.hash}</span></div>
        </div>
      </div>
    </div>`}};Xt.styles=W`
    ${ki}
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
    .pay {
      display: flex;
      gap: 1.5em;
      margin-block-start: 0.8em;
      padding: 0.65em 1.5em;
      border: thin solid var(--bp-rule);
      border-radius: 0.8em;
      font-size: 0.92em;
    }
    .pay > b {
      flex: none;
    }
    .pay > div {
      flex: 1;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .it {
      display: inline-block; /* a number goes to the next line whole */
      max-inline-size: 100%;
      margin-inline-end: 1.3em;
      vertical-align: top;
    }
    .pt {
      white-space: pre-line;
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
    td .face {
      direction: rtl;
      font-size: 0.85em;
      color: var(--bp-ink-2);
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
  `;ye([k({attribute:!1})],Xt.prototype,"snapshot",2);ye([k()],Xt.prototype,"watermark",2);ye([k()],Xt.prototype,"logo",2);ye([k()],Xt.prototype,"hash",2);ye([c()],Xt.prototype,"zoom",2);Xt=ye([L("elec-bill-paper")],Xt);var Yn=Object.defineProperty,Gn=Object.getOwnPropertyDescriptor,st=(t,e,s,i)=>{for(var r=i>1?void 0:i?Gn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Yn(e,s,r),r};const ka={email:a("דוא״ל"),hand:a("מסירה ידנית"),other:a("אחר")};let X=class extends wt{constructor(){super(...arguments),this.billId="",this.st="loading",this.bill=null,this.events=[],this.dlg="",this.busy=!1,this.error="",this.pdfFail=null,this.reason="",this.reasonTouched=!1,this.date="",this.how="email",this.text="",this.openingMeter=null,this.openingInfo="",this.daily=!1,this.told=null,this.jump=new dr(this,"energy",{preview:t=>w().previewJump(this.bill,t),save:async t=>{this.bill=await w().changeJump(this.bill,t),[this.told]=await Promise.all([w().beforeIssue(this.billId).catch(()=>null),this.refreshEvents()])},error:B}),this.loaded="",this.loadSeq=0}willUpdate(t){t.has("billId")&&this.billId&&this.loaded!==this.billId&&(this.loaded=this.billId,this.load())}async load(){const t=++this.loadSeq,e=this.billId;this.st="loading",this.pdfFail=null;try{const[s,i]=await Promise.all([w().getBill(e),w().billEvents(e).catch(()=>[])]);if(t!==this.loadSeq)return;this.bill=s,this.events=i,this.st="ready"}catch(s){if(t!==this.loadSeq)return;this.error=B(s),this.st=Ve(s)==="forbidden"?"forbidden":"error"}}async refreshEvents(){this.events=await w().billEvents(this.billId).catch(()=>this.events)}open(t){this.dlg=t,this.error="",this.reason="",this.reasonTouched=!1,this.text="",this.date=Et(),this.how="email"}close(){this.dlg=""}async act(t,e){if(!this.busy){this.busy=!0,this.error="";try{const s=await t();s&&(this.bill=s),this.close(),await this.refreshEvents(),e?.(s)}catch(s){const i=cr(s);i?this.told=i:this.error=B(s)}finally{this.busy=!1}}}async openIssue(){this.busy||(this.busy=!0,this.told=await w().beforeIssue(this.billId).catch(()=>null),this.busy=!1,this.open("issue"))}issue(t){if(t.detail>1)return;const e=this.bill;this.act(()=>w().issueBill(e,this.told?.revision??void 0,this.reason.trim()||void 0),()=>{this.pdf("check")})}async pdf(t){const e=this.bill;this.pdfFail=null;try{const s=await w().fetchPdf(e.id);if(e.state!=="draft"&&e.pdf&&e.pdf.state!=="stored"&&(this.bill=await w().getBill(e.id).catch(()=>this.bill)),t==="check")return;const i=URL.createObjectURL(s);if(t==="view")window.open(i,"_blank","noopener");else{const r=document.createElement("a");r.href=i,r.download=`${e.number??`draft-${e.id}`}.pdf`,r.click()}window.setTimeout(()=>URL.revokeObjectURL(i),3e4)}catch(s){this.pdfFail={code:Ve(s),text:B(s)}}}btn(t,e){switch(t){case"issue":return n`<sw-button variant="primary" data-act="issue" @click=${()=>void this.openIssue()}>${a("הנפקה")}</sw-button>`;case"sent":return n`<sw-button variant=${e.state==="issued"?"primary":"secondary"} data-act="sent" @click=${()=>this.open("sent")}>${a("סימון כנשלח")}</sw-button>`;case"paid":return n`<sw-button variant=${e.state==="sent"?"primary":"secondary"} data-act="paid" @click=${()=>this.open("paid")}>${a("סימון כשולם")}</sw-button>`;case"recalculate":return n`<sw-button data-act="recalculate" ?disabled=${this.busy} @click=${()=>void this.act(()=>w().recalcBill(e))}>${a("חישוב מחדש")}</sw-button>`;case"pdf":return e.state==="draft"?n`<sw-button data-act="pdf" @click=${()=>void this.pdf("view")}>${a("תצוגת PDF")}</sw-button>`:n`<sw-button data-act="pdf" @click=${()=>void this.pdf("download")}>${a("הורדת PDF")}</sw-button>`;case"correct":return n`<sw-button data-act="correct" @click=${()=>this.open("correct")}>${a("תיקון")}</sw-button>`;case"void":return n`<sw-button variant="danger" data-act="void" @click=${()=>this.open("void")}>${a("ביטול")}</sw-button>`;case"delete":return n`<sw-button variant="danger" data-act="delete" @click=${()=>this.open("delete")}>${a("מחיקת טיוטה")}</sw-button>`;default:return d}}render(){if(!j().bills)return n`<div class="page" data-elec="bill" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לחיובים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="bill" data-state="loading">${gt(4)}</div>`;if(this.st!=="ready"||!this.bill)return n`<div class="page" data-elec="bill" data-state=${this.st}><div class="row"><a class="btn ghost sm" href=${R.bills()}>${a("→ חיובים")}</a></div>${C(this.st==="forbidden"?"forbidden":"error",this.st==="forbidden"?"lock":"warning",this.error||a("לא ניתן לטעון את החיוב"),this.st==="error"?{label:a("נסה שוב"),run:()=>void this.load()}:void 0)}</div>`;const t=this.bill,e=t.snapshot,s=t.state==="draft"?"טיוטה":t.state==="void"?"בוטל":"",i=n`${t.actions.map(h=>this.btn(h,t))}`,r=t.notes??e.notes,o=t.state==="draft"?r.filter(h=>h.code==="meter_not_reporting"||h.code==="carried_in"):[],l=n`<div class="card"><div class="hd"><b class="h3">${a("פרטים")}</b></div><dl class="kv" data-bill-details>
        <dt>${a("חשבון")}</dt><dd><a data-content class="lnk" href=${R.account(t.account_id)}>${t.account_name}</a></dd><dt>${a("לקוח")}</dt><dd>${t.customer.name}</dd>
        <dt>${a("תקופה")}</dt><dd>${b(N(t.period.from))} - ${b(N(t.period.to))}</dd>
        ${t.issue_date?n`<dt>${a("הונפק")}</dt><dd>${b(N(t.issue_date))}</dd>`:d}${t.due_date?n`<dt>${a("לתשלום עד")}</dt><dd>${b(N(t.due_date))}</dd>`:d}
        ${t.sent?n`<dt>${a("נשלח")}</dt><dd><span class="num" data-sent-at>${N(t.sent.at,e.period.timezone)}</span> · ${ka[t.sent.how]}</dd>`:d}${t.paid?n`<dt>${a("שולם")}</dt><dd><span class="num" data-paid-at>${N(t.paid.at,e.period.timezone)}</span>${t.paid.reference?n` · ${b(t.paid.reference)}`:d}</dd>`:d}
        <dt>${a("מקור")}</dt><dd>${t.origin==="auto"?a("נוצר אוטומטית"):a("נוצר ידנית")}</dd></dl></div>
      ${this.openingCard(t)}
      ${this.touCard(e)}
      <div class="card"><div class="hd"><b class="h3">${a("יומן")}</b></div><div class="list" data-bill-log>${this.events.map(h=>n`<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="num mut" style="min-inline-size:112px">${qs(h.at,e.period.timezone)}</span><span>${h.text}</span></div>`)}</div></div>`;return n`<div class="page" data-elec="bill" data-state="ready" data-bill-state=${t.state} data-bill-id=${t.id}>
      <div class="row"><a class="btn ghost sm" href=${R.bills()} data-back>${a("→ חיובים")}</a></div>
      <div class="row"><b class="h2 num" data-bill-number>${t.number??a("טיוטה")}</b>${Ls(t.state)}
        ${t.replaces_bill_id&&e.bill.replaces?n`<span class="mut">${a("מחליף את")} <a class="lnk num" href=${R.bill(t.replaces_bill_id)}>${e.bill.replaces.number}</a></span>`:d}
        ${t.replaced_by_bill_id?n`<span class="mut">${a("הוחלף בחיוב")} <a class="lnk" href=${R.bill(t.replaced_by_bill_id)}>${a("המתוקן")}</a></span>`:d}
        <span class="sp"></span>${this.phone?d:i}</div>
      ${this.phone?n`<div class="row" data-actions>${i}</div>`:d}
      ${this.pdfNotice(t)}
      ${t.state==="void"&&t.void?z("err",n`<b>${a("בוטל:")}</b> ${t.void.reason}`):d}
      ${t.waits_for?n`<div data-waits>${z("warn",As(t))}</div>`:d}
      ${hr(t)}
      ${o.map(h=>z("warn",h.text??h.text_he))}
      <div class="cols side-l"><div style="min-inline-size:0"><elec-bill-paper .snapshot=${e} watermark=${s} .hash=${(t.snapshot_sha256??"").slice(0,12).replace(/(.{4})/g,"$1 ").trim()} .logo=${this.logoSrc()}></elec-bill-paper></div><div class="col">${l}</div></div>
      ${this.daily&&e.tou?this.dailyTable(e.tou):d}
      ${this.dialogs(t)}
    </div>`}openingCard(t){const e=t.snapshot.period.start_utc,s=t.snapshot.meters.filter(i=>i.start.kind==="first_reading"||i.start.kind==="none");return t.state!=="draft"||!e||!s.length||!j().manage?d:n`<div class="card" data-card="opening"><div class="hd"><b class="h3">${a("קריאת פתיחה")}</b></div>
      <div class="list">${s.map(i=>n`<div class="row" data-opening-meter=${i.meter_id} style="flex-wrap:nowrap"><div class="grow"><div class="b">${i.name}</div><div class="mut">${i.start.reading_kwh===null?Gt(null):n`${b(Gt(i.start.reading_kwh))} · ${Xa(i.start.kind)}`}</div></div>
        <sw-button size="sm" data-opening-enter @click=${()=>this.openOpening(i)}>${a("הזנה")}</sw-button></div>`)}</div></div>`}openOpening(t){this.open("opening"),this.openingMeter=t,this.openingInfo=""}async saveOpening(){const t=this.bill,e=this.openingMeter,s=us(this.text),i=t.snapshot.period.start_utc;if(!(!e||s===null||!i||this.busy)){this.busy=!0,this.error="";try{const r={read_at:i,value:s,unit:"kWh",note:this.reason.trim()||void 0},o=await da(e.meter_id,{...r,dry_run:!0});if(o.reading.effect!=="allocation"){this.openingInfo=ca(o.reading.effect_reason,o.reading.message);return}const l=await da(e.meter_id,r);if(l.reading.effect!=="allocation"){this.openingInfo=ca(l.reading.effect_reason,l.reading.message);return}this.bill=await w().recalcBill(t),this.close(),await this.refreshEvents()}catch(r){this.error=B(r)}finally{this.busy=!1}}}touCard(t){const e=t.tou;return e?n`<div class="card" data-card="tou"><div class="hd"><b class="h3">${a("לפי שעות")}</b><span class="sp"></span>
        <button type="button" class="btn ghost sm" data-tou-daily aria-expanded=${this.daily?"true":"false"} @click=${()=>this.daily=!this.daily}>${this.daily?a("הסתרת הפירוט היומי"):a("פירוט יומי")}</button></div>
      <sw-table bare static-rows class="t" data-tou-bands .columns=${this.bandColumns(e)} .rows=${e.by_band}
        .rowAttrs=${s=>({"data-band":s.band.id})}></sw-table>
      ${e.special_days.some(s=>s.kind!=="regular")?n`<div class="mut" style="margin-block-start:8px">${a("ימים מיוחדים:")} ${e.special_days.filter(s=>s.kind!=="regular").map(s=>`${N(s.date)} ${s.name_he}`).join(", ")}</div>`:d}</div>`:d}bandColumns(t){return[{key:"band",label:a("פס"),render:e=>n`<b>${Q("bands",e.band,t.names_en)}</b>`},{key:"hours",label:a("שעות"),kind:"num",render:e=>M(e.hours)},{key:"kwh",label:a("קוט״ש"),kind:"num",render:e=>M(e.kwh)},{key:"amount",label:a("לפני מע״מ"),kind:"num",render:e=>`${M(e.amount_ex_vat)} ₪`}]}dailyColumns(t,e){return[{key:"date",label:a("תאריך"),render:s=>n`<span class="num">${N(s.date)}</span>`},{key:"type",label:a("סוג יום"),render:s=>n`${t.names.day_types[s.day_type]!==void 0?Q("day_types",{id:s.day_type,name_he:t.names.day_types[s.day_type]},t.names_en):s.day_type}${s.special?n` <span class="chip" data-tone="info" data-nodot>${s.special.name_he}</span>`:d}`},...e.map(s=>({key:`band-${s}`,label:Q("bands",{id:s,name_he:t.names.bands[s]},t.names_en),kind:"num",render:i=>{const r=i.bands.find(o=>o.band===s);return r?M(r.kwh):""}})),{key:"total",label:a("סה״כ"),kind:"num",render:s=>n`<b>${M(s.kwh)}</b>`}]}dailyTable(t){const s=Object.keys(t.names.bands).filter(i=>t.daily.some(r=>r.bands.some(o=>o.band===i)));return n`<div class="card flush" data-tou-daily-table><div class="hd"><b class="h3">${a("פירוט יומי לפי שעות (קוט״ש)")}</b><span class="sp"></span><span class="mut">${a("לעיון; כל ערך מעוגל בנפרד")}</span></div>
      <sw-table bare static-rows class="t" .columns=${this.dailyColumns(t,s)} .rows=${t.daily}
        .rowAttrs=${i=>({"data-day":String(i.date)})}></sw-table></div>`}pdfNotice(t){const e=t.pdf?.state,s=t.pdf?.error_code||"pdf_render_failed",i=this.pdfFail??(e==="failed"?{code:s,text:cs[s]??cs.pdf_render_failed}:e==="unavailable"?{code:"pdf_unavailable",text:cs.pdf_unavailable}:null);if(!i)return d;const r=Dr.includes(i.code),o=i.code==="pdf_unavailable"?"unavailable":"failed";return n`<div class="alert ${r?"err":"warn"}" role="alert" data-pdf-error data-pdf-state=${o} data-pdf-code=${i.code}><span class="x" aria-hidden="true">!</span><div>${i.text}</div>${r?n`<sw-button size="sm" data-pdf-retry @click=${()=>void this.pdf(t.state==="draft"?"view":"download")}>${a("הפקת PDF מחדש")}</sw-button>`:d}</div>`}logoSrc(){const t=this.bill.snapshot.business.logo;return t?w().logoUrl(t.sha256):""}dialogs(t){const e=this.error?z("err",this.error):d,s=(l=a("ביטול"))=>n`<sw-button slot="actions" data-cancel @click=${()=>this.close()}>${l}</sw-button>`,i=pr(this.told),r=`${Kr(t.number??"")}-${t.revision+1}`,o=!this.reason.trim();return n`
      <elec-dialog heading=${a("הנפקת חיוב")} row ?open=${this.dlg==="issue"&&!this.jump.open} data-dialog="issue" @close=${()=>this.close()}>
        <div>${a("החיוב יקבל מספר. אחרי ההנפקה אי אפשר לערוך אותו, רק לבטל או לתקן.")}</div>
        <dl class="kv"><dt>${a("חשבון")}</dt><dd>${t.account_name}</dd><dt>${a("תקופה")}</dt><dd>${b(Dt(t.period.from,t.period.to))}</dd><dt>${a("סה״כ לתשלום")}</dt><dd>${b(Fs(t.total))}</dd></dl>${ur(this.told,"energy",this.jump)}${mr(this.told,this.reason,l=>this.reason=l)}${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||fr(this.told,this.reason)} @click=${l=>this.issue(l)}>${i?a("הנפקה בכל זאת"):a("הנפקה")}</sw-button>${i?s(a("חזרה")):s()}
      </elec-dialog>
      ${this.jump.dialog({amount:t.kwh,total:t.total})}
      <elec-dialog heading=${a("ביטול חיוב {no}",{no:t.number??""})} ?open=${this.dlg==="void"} data-dialog="void" @close=${()=>this.close()}>
        <div>${a("החיוב יישאר ברשימה במצב בוטל. המספר לא ישמש שוב.")}</div>
        <div class="fld"><label for="vr">${a("סיבת הביטול")}</label>
          <textarea id="vr" data-reason class="${o&&this.reasonTouched?"err":""}" aria-required="true" placeholder=${a("חובה")} .value=${this.reason} @input=${l=>{this.reason=l.target.value,this.reasonTouched=!0}} @blur=${()=>this.reasonTouched=!0}></textarea>
          ${o&&this.reasonTouched?n`<div class="msg" role="alert" data-reason-error>${a("צריך לכתוב סיבה")}</div>`:d}</div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy||o} @click=${()=>void this.act(()=>w().voidBill(t.id,this.reason))}>${a("ביטול החיוב")}</sw-button>${s(a("חזרה"))}
      </elec-dialog>
      <elec-dialog heading=${a("תיקון חיוב")} ?open=${this.dlg==="correct"} data-dialog="correct" @close=${()=>this.close()}>
        <div>${a("תיווצר טיוטה מתוקנת")}${t.number?n` ${a("עם המספר")} <b class="num">${r}</b>`:""}. ${a("כשהיא תונפק, החיוב")} ${b(t.number??"")} ${a("יבוטל אוטומטית.")}</div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(async()=>{const l=await w().correctBill(t.id);Z(F.bill(l.id)),this.billId=l.id})}>${a("יצירת טיוטה מתוקנת")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("סימון כנשלח")} ?open=${this.dlg==="sent"} data-dialog="sent" @close=${()=>this.close()}>
        <div class="form">
          <div class="fld"><label for="sd">${a("תאריך משלוח")}</label><input id="sd" type="date" lang=${It()} class="ltr ${rt(this.date)?"":"err"}" data-date .value=${this.date} @change=${l=>this.date=l.target.value} /></div>
          <div class="fld"><span class="lbl">${a("אופן משלוח")}</span><sw-segmented label=${a("אופן משלוח")} value=${this.how} @change=${l=>this.how=l.detail.value}
        .options=${["email","hand","other"].map(l=>({value:l,label:ka[l],attrs:{"data-how":l}}))}></sw-segmented></div>
        </div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!rt(this.date)} @click=${()=>void this.act(()=>w().markSent(t.id,{at:this.date,how:this.how,note:"",row_version:t.row_version}))}>${a("שמירה")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("סימון כשולם")} ?open=${this.dlg==="paid"} data-dialog="paid" @close=${()=>this.close()}>
        <div class="form">
          <div class="fld"><label for="pd">${a("תאריך תשלום")}</label><input id="pd" type="date" lang=${It()} class="ltr ${rt(this.date)?"":"err"}" data-date .value=${this.date} @change=${l=>this.date=l.target.value} /></div>
          <div class="fld"><label for="pr">${a("אסמכתה (לא חובה)")}</label><input id="pr" class="ltr" data-reference placeholder=${a("לא חובה")} .value=${this.text} @input=${l=>this.text=l.target.value} /></div>
        </div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!rt(this.date)} @click=${()=>void this.act(()=>w().markPaid(t.id,{at:this.date,reference:this.text.trim(),row_version:t.row_version}))}>${a("שמירה")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("קריאת פתיחה - {name}",{name:this.openingMeter?.name??""})} ?open=${this.dlg==="opening"} data-dialog="opening" @close=${()=>this.close()}>
        <div>${a("מה הראה המונה ב-")}${b(N(t.period.from))} ${a("בשעה {time}. הצריכה מאז ועד הקריאה הראשונה שנקלטה תתווסף לחיוב.",{time:t.snapshot.period.from_time??"00:00"})}
          ${a("אם חלק מהזמן הזה כבר נמדד במערכת, תתווסף רק הצריכה שלפני המדידה הראשונה; אם הוא כולו נמדד, לא תתווסף צריכה והקריאה לא תישמר.")}</div>
        <div class="form">
          <div class="fld"><label for="ov">${a("קריאה (קוט״ש)")}</label><input id="ov" class="ltr ${this.text&&us(this.text)===null?"err":""}" inputmode="decimal" data-opening-value .value=${this.text} @input=${l=>this.text=l.target.value} /></div>
          <div class="fld"><label for="on">${a("הערה (לא חובה)")}</label><input id="on" data-opening-note placeholder=${a("לא חובה")} .value=${this.reason} @input=${l=>this.reason=l.target.value} /></div>
        </div>${this.openingInfo?z("warn",this.openingInfo):d}${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||us(this.text)===null} @click=${()=>void this.saveOpening()}>${a("שמירה וחישוב מחדש")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("מחיקת טיוטה")} ?open=${this.dlg==="delete"} data-dialog="delete" @close=${()=>this.close()}>
        <div>${a("הטיוטה תימחק. אפשר ליצור אחרת מעמוד החשבון.")}</div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(async()=>{await w().deleteDraft(t),Z(F.bills())})}>${a("מחיקה")}</sw-button>${s()}
      </elec-dialog>`}};st([k()],X.prototype,"billId",2);st([c()],X.prototype,"st",2);st([c()],X.prototype,"bill",2);st([c()],X.prototype,"events",2);st([c()],X.prototype,"dlg",2);st([c()],X.prototype,"busy",2);st([c()],X.prototype,"error",2);st([c()],X.prototype,"pdfFail",2);st([c()],X.prototype,"reason",2);st([c()],X.prototype,"reasonTouched",2);st([c()],X.prototype,"date",2);st([c()],X.prototype,"how",2);st([c()],X.prototype,"text",2);st([c()],X.prototype,"openingMeter",2);st([c()],X.prototype,"openingInfo",2);st([c()],X.prototype,"daily",2);st([c()],X.prototype,"told",2);X=st([L("elec-bill-page")],X);var Xn=Object.defineProperty,Jn=Object.getOwnPropertyDescriptor,pt=(t,e,s,i)=>{for(var r=i>1?void 0:i?Jn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Xn(e,s,r),r};const Qn=new Set(["card","match"]);let it=class extends wt{constructor(){super(...arguments),this.live=new es(this),this.segments=[],this.params=new URLSearchParams,this.st="loading",this.list=[],this.q="",this.card=null,this.cardSt="loading",this.form=pa(),this.errs={},this.busy=!1,this.error="",this.confirmDel=!1,this.overview=null,this.saves=0,this.listPlace={show:"all",query:"",page:1},this.shown="",this.numSeq=0}get opens(){const t=j();return t.bills||te()&&t.keeps}connectedCallback(){super.connectedCallback(),this.opens&&this.loadList(),te()&&Promise.all([he(()=>import("./list-view-BJP_q6d-.js"),__vite__mapDeps([0]),import.meta.url),he(()=>import("./card-page-DYxOEp7N.js"),__vite__mapDeps([0]),import.meta.url),he(()=>import("./match-page-CnXiazX2.js"),__vite__mapDeps([0]),import.meta.url),he(()=>import("./create-dialog-DeRQ35zA.js"),__vite__mapDeps([0]),import.meta.url)]).then(()=>this.requestUpdate())}willUpdate(t){if(!t.has("segments"))return;const e=this.segments[0]??"";if(e!==this.shown)if(this.shown=e,this.error="",this.errs={},this.confirmDel=!1,!e)this.card=null;else if(e==="new"){this.card=null,this.cardSt="ready",this.form=pa();const s=++this.numSeq;w().nextCustomerNumber().then(i=>this.form=Qr(this.form,i,this.shown==="new"&&s===this.numSeq)).catch(()=>{})}else Qn.has(e)||this.loadCard(e)}async loadList(t=!1){t||(this.st="loading");try{[this.list,this.overview]=await Promise.all([w().listCustomers(),te()?Jr().then(e=>e.items):null]),this.st=this.list.length?"ready":"empty"}catch{this.st="error"}}async loadCard(t){this.cardSt="loading";try{const e=await w().getCustomer(t);this.card=e,this.form=Zr(e),this.cardSt="ready"}catch{this.cardSt="error"}}close(){Z(this.params.get("edit")==="1"&&this.card?F.customer(this.card.id):F.customers())}validate(){const t={name:a("צריך לכתוב שם ללקוח"),email:a("כתובת דוא״ל לא תקינה"),customer_number:a("מספר לקוח הוא ספרות בלבד")},e={};for(const s of tn(this.form,{numberRequired:!0}))e[s]=t[s];return this.errs=e,!Object.keys(e).length}async save(){if(!(this.busy||!this.validate())){this.busy=!0,this.error="";try{if(this.card)this.card=await w().updateCustomer(this.card.id,this.card.revision,ua(this.form,this.card)),this.saves++;else{const t=await w().createCustomer(ua(this.form));await this.loadList(),Z(F.customer(t.id));return}await this.loadList()}catch(t){const e=fe(t);Object.keys(e).length?this.errs=e:this.error=B(t)}finally{this.busy=!1}}}async removeCustomer(){if(!(!this.card||this.busy)){this.busy=!0;try{await w().deleteCustomer(this.card.id,this.card.revision),this.confirmDel=!1,await this.loadList(),Z(F.customers())}catch(t){this.confirmDel=!1,this.error=B(t)}finally{this.busy=!1}}}field(t,e,s={}){return en(t,{idPrefix:"f-",label:e,value:this.form[t],error:this.errs[t],readonly:s.ro||!j().keeps,wide:s.wide,ltr:s.ltr,area:s.area,placeholder:s.ph??"",onInput:i=>{this.form={...this.form,[t]:i},!s.area&&this.errs[t]&&(this.errs={...this.errs,[t]:""})}})}renderCard(){const t=j(),e=this.card;return n`<sw-sheet open wide solid .heading=${e?a("כרטיס לקוח"):a("לקוח חדש")} data-customer-card @close=${()=>this.close()}>
        <div class="col" style="gap:14px">
        ${this.cardSt==="loading"?gt(4):this.cardSt==="error"?C("error","warning",a("לא ניתן לטעון את הלקוח"),{label:a("נסה שוב"),run:()=>void this.loadCard(this.segments[0])}):n`
          <div class="form">${this.field("name",a("שם הלקוח"),{wide:!0})}${this.field("customer_number",a("מספר לקוח"),{ltr:!0})}${this.field("tax_id",a("ח.פ. / ע.מ. (לא חובה)"),{ltr:!0,ph:a("לא חובה")})}
            ${this.field("address",a("כתובת למשלוח החיוב"),{wide:!0})}${this.field("phone",a("טלפון"),{ltr:!0})}${this.field("email",a("דוא״ל"),{ltr:!0})}${this.field("notes",a("הערות"),{wide:!0,ph:a("לא חובה"),area:!0})}</div>
          ${e?n`<b class="h3">${a("חשבונות")}</b>
            <div class="list" data-customer-accounts>${(e.accounts??[]).map(s=>n`<a data-content class="li" href=${R.account(s.id)}><div class="grow"><div class="t1">${s.name}</div></div></a>`)}${e.accounts?.length?d:n`<div class="mut">${a("אין חשבונות ללקוח")}</div>`}</div>
            ${lt()?.customer(e.id)}
            ${e.bills?.length?n`<b class="h3">${a("חיובים אחרונים")}</b>${Us(e.bills.slice(0,4),{phone:!0})}`:d}`:d}
          ${e&&t.keeps&&te()&&this.overview?.some(s=>!s.id&&s.energy_customer_id===e.id)?n`<p class="mut" style="margin:0" data-to-match>${a("הלקוח עוד לא מקושר ליחידה.")} <a href=${la()}>${a("למסך ההתאמה")}</a></p>`:d}
          ${this.error?z("err",this.error):d}
          ${t.keeps?n`<div class="row"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save()}>${a("שמירה")}</sw-button><span class="sp"></span>${e&&t.manage?n`<sw-button variant="danger" data-delete @click=${()=>this.confirmDel=!0}>${a("מחיקת לקוח")}</sw-button>`:d}</div>`:d}`}
        <elec-dialog heading=${a("מחיקת לקוח")} ?open=${this.confirmDel} data-dialog="delete-customer" @close=${()=>this.confirmDel=!1}>
          <div>${a("הלקוח יימחק. חיובים שהונפקו שומרים עותק של פרטיו.")}</div>
          ${te()?n`<div data-delete-places>${a("הרישום שלו ביחידות מסתיים, אלא אם רשומים אצלו דיירים: אז הוא נשאר הלקוח שלהם, בלי חשבונות.")}</div>`:d}
          <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.removeCustomer()}>${a("מחיקה")}</sw-button>
          <sw-button slot="actions" @click=${()=>this.confirmDel=!1}>${a("ביטול")}</sw-button>
        </elec-dialog>
        </div>
      </sw-sheet>`}rows(){const t=new Map(this.list.map(e=>[e.id,e]));return(this.overview??[]).map(e=>{const s=e.energy_customer_id?t.get(e.energy_customer_id):void 0;return{key:e.energy_customer_id??e.id??"",company:e.kind==="company",name:e.name,number:s?.customer_number??"",phone:s?.phone??"",email:s?.email??"",accounts:s?s.account_count:null,where:vr(e.places),owes:e.bills?Number(e.bills.to_pay):null,late:!!e.bills?.late,href:Yr(e.id??"",e.energy_customer_id)}})}goToNext(t){const e=this.overview?.find(s=>s.id===t)?.energy_customer_id;Z(e?F.customer(e):t?`${F.customers()}/card/${t}`:F.customers())}linked(){const[t,e]=this.segments,s=this.phone,i=j().keeps;if(t==="match")return n`<customer-match-page back=${R.customers()} .numbers=${new Map(this.list.map(h=>[h.id,h.customer_number]))} @customers-changed=${()=>void this.loadList(!0)}></customer-match-page>`;const r=t==="card"?e:this.overview?.find(h=>h.energy_customer_id===t)?.id,o=this.params.get("edit")==="1";if(r)return n`<customer-card-page customerId=${r} .version=${this.saves} add=${this.params.get("add")??""} back=${R.customers()} backLabel=${a("כל הלקוחות")} @customer-apart=${()=>{Z(`${F.customers()}/card/${r}`),this.loadList(!0)}} @customers-changed=${()=>void this.loadList(!0)}></customer-card-page>${o?this.renderCard():d}`;const l=this.st==="loading"?gt(5):this.st==="error"?C("error","warning",a("לא ניתן לטעון את הלקוחות"),{label:a("נסה שוב"),run:()=>void this.loadList()}):n`<customer-list-view .layout=${s?"phone":"wide"} .rows=${this.rows()} .kept=${this.listPlace} match=${i?la():""} create=${i?`#${F.customers()}/new`:""}></customer-list-view>`;return t==="new"&&i?n`${l}<customer-create-dialog open door="electricity" .source=${$r} .layout=${s?"phone":"wide"} @close=${()=>Z(F.customers())}
        @saved=${h=>{this.loadList(!0).then(()=>Z(F.customer(h.detail.made.id)))}}
        @turned=${h=>{this.loadList(!0).then(()=>this.goToNext(h.detail.id))}}></customer-create-dialog>`:n`${l}${t&&this.st!=="loading"?this.renderCard():d}`}render(){const t=j();if(this.opens&&te())return n`<div class="page linked" data-elec="customers" data-state=${this.st}>${this.linked()}</div>`;if(!this.opens)return n`<div class="page" data-elec="customers" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה ללקוחות"))}</div>`;const e=this.list.filter(i=>sn(i,this.q));let s;return this.st==="loading"?s=gt(5):this.st==="error"?s=C("error","warning",a("לא ניתן לטעון את הלקוחות"),{label:a("נסה שוב"),run:()=>void this.loadList()}):this.st==="empty"?s=C("empty","user",a("אין לקוחות עדיין"),t.keeps?{label:a("+ לקוח חדש"),primary:!0,run:()=>Z(`${F.customers()}/new`)}:void 0):e.length?s=n`<div class="grid-cards" data-elec-list>${e.map(i=>n`<div class="card" data-customer-row=${i.id}>
        <div class="row" style="flex-wrap:nowrap"><div class="chip c-acc nodot" style="inline-size:36px;block-size:36px;justify-content:center;padding:0" aria-hidden="true">${i.name.slice(0,2)}</div><div style="min-inline-size:0"><a class="rowlink h3" href=${R.customer(i.id)}>${i.name}</a><div class="mut">${a("מספר לקוח")} ${b(i.customer_number)}</div></div></div>
        <dl class="kv" style="margin-block-start:10px"><dt>${a("חשבונות")}</dt><dd>${i.account_count}</dd>${i.phone?n`<dt>${a("טלפון")}</dt><dd>${b(i.phone)}</dd>`:d}${i.email?n`<dt>${a("דוא״ל")}</dt><dd>${b(i.email)}</dd>`:d}</dl></div>`)}</div>`:s=C("empty","search",a("לא נמצאו לקוחות")),n`<div class="page" data-elec="customers" data-state=${this.st}>
      <div class="row"><input type="search" data-search aria-label=${a("חיפוש לקוח")} placeholder=${a("חיפוש לקוח")} .value=${this.q} @input=${i=>this.q=i.target.value} /><span class="sp"></span>
        ${t.keeps?n`<a class="btn pri ${this.phone?"sm":""}" data-new-customer href=${`#${F.customers()}/new`}>${a("+ לקוח חדש")}</a>`:d}</div>
      ${s}
      ${this.segments[0]?this.renderCard():d}
    </div>`}};it.styles=[yt,W`
    /* the card and the list take the room down to the edge of the shell */
    .linked { flex: 1; min-block-size: 0; padding-block-end: var(--sw-s-1); }
    .linked > customer-list-view, .linked > customer-card-page, .linked > customer-match-page { flex: 1 1 0; min-block-size: 0; }
  `];pt([k({attribute:!1})],it.prototype,"segments",2);pt([k({attribute:!1})],it.prototype,"params",2);pt([c()],it.prototype,"st",2);pt([c()],it.prototype,"list",2);pt([c()],it.prototype,"q",2);pt([c()],it.prototype,"card",2);pt([c()],it.prototype,"cardSt",2);pt([c()],it.prototype,"form",2);pt([c()],it.prototype,"errs",2);pt([c()],it.prototype,"busy",2);pt([c()],it.prototype,"error",2);pt([c()],it.prototype,"confirmDel",2);pt([c()],it.prototype,"overview",2);pt([c()],it.prototype,"saves",2);it=pt([L("elec-customers-page")],it);var Zn=Object.defineProperty,to=Object.getOwnPropertyDescriptor,_e=(t,e,s,i)=>{for(var r=i>1?void 0:i?to(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Zn(e,s,r),r};const xa=Array.from({length:97},(t,e)=>Ir(e*15)),Ea=/^\d{2}-\d{2}$/;let Jt=class extends wt{constructor(){super(...arguments),this.definition=null,this.readonly=!1,this.errorPath="",this.priceMode="ex_vat",this.vatRate=null}emit(t){this.definition=t,this.dispatchEvent(new CustomEvent("tou-change",{detail:t,bubbles:!0,composed:!0}))}edit(t){if(!this.definition||this.readonly)return;const e=He(this.definition);t(e),this.emit(e)}bad(t){return this.errorPath&&(this.errorPath===t||this.errorPath.startsWith(t+"[")||this.errorPath.startsWith(t+"."))?"err-on":""}bandName(t){const e=this.definition?.bands.find(s=>s.id===t);return e?Q("bands",e):t}prices(t){return n`<div class="card" data-tou-prices>
      <div class="hd"><b class="h3">${a("מחירים לקוט״ש")}</b><span class="sp"></span><span class="hint">${this.priceMode==="inc_vat"?a("המחירים כוללים מע״מ"):a("המחירים לפני מע״מ")}</span></div>
      <sw-table bare static-rows class="t" .columns=${this.priceColumns(t)} .rows=${t.bands}
        .rowAttrs=${e=>({"data-tou-band":e.id})}></sw-table>
    </div>`}priceColumns(t){return[{key:"band",label:a("פס"),render:e=>n`<span part="tou-band"><span part="tou-swatch" style="background:${Ae(t,e.id)}"></span><b>${Q("bands",e)}</b>${e.id===t.default_band?n`<span class="mut">(${a("שאר השעות")})</span>`:d}</span>`},...t.seasons.map(e=>({key:`season-${e.id}`,label:Q("seasons",e),render:s=>this.priceCell(t,e,s)}))]}priceCell(t,e,s){const i=t.prices[e.id]?.[s.id]??"";if(!Rr(t,e.id).includes(s.id)&&(i===""||i===null))return n`<span class="mut">-</span>`;const r=this.vatRate,o=Number(i),l=r!==null&&i!==""&&Number.isFinite(o)?this.priceMode==="ex_vat"?o*(1+r):o/(1+r):null,h=l!==null?`${this.priceMode==="ex_vat"?a("כולל מע״מ"):a("לפני מע״מ")} ${at(l)}`:"",m=!!this.bad(`prices.${e.id}.${s.id}`);return n`<sw-field part="field tou-price" unit="₪" hint=${h}><input class="ltr ${m?"err":""}" inputmode="decimal" aria-label=${a("{band} ב{season}",{band:Q("bands",s),season:Q("seasons",e)})}
      aria-invalid=${m?"true":"false"} data-tou-price=${`${e.id}:${s.id}`} .value=${i??""} ?disabled=${this.readonly}
      @input=${p=>this.edit(v=>{(v.prices[e.id]??={})[s.id]=p.target.value.trim()||null})} /></sw-field>`}dayRow(t,e,s,i,r){const o=t.schedule[e]?.[s]??[],l=t.bands.filter(v=>v.id!==t.default_band),h=r[e]?.[s]??[],m=(v,y)=>(Number(y.slice(0,2))*60+Number(y.slice(3))-(Number(v.slice(0,2))*60+Number(v.slice(3))))/1440*100,p=`schedule.${e}.${s}`;return n`<div class="b">${i}</div>
      <div class="day ${this.bad(p)}" data-tou-day=${`${e}:${s}`}>
        <div class="bar" role="img" aria-label=${`${i}: `+h.map(v=>`${v.from}-${v.to} ${this.bandName(v.band)}`).join(", ")}>${h.map(v=>n`<i style="inline-size:${m(v.from,v.to)}%;background:${Ae(t,v.band)}" title=${`${v.from}-${v.to} ${this.bandName(v.band)}`} data-cell=${v.band}></i>`)}</div>
        <div class="ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
        ${o.map((v,y)=>n`<div class="rng" data-tou-range=${`${e}:${s}:${y}`}>
          <select aria-label=${a("משעה")} ?disabled=${this.readonly} @change=${_=>this.edit(x=>{x.schedule[e][s][y][0]=_.target.value})}>${xa.slice(0,96).map(_=>n`<option .selected=${_===v[0]} value=${_}>${_}</option>`)}</select>
          <span>${a("עד")}</span>
          <select aria-label=${a("עד שעה")} ?disabled=${this.readonly} @change=${_=>this.edit(x=>{x.schedule[e][s][y][1]=_.target.value})}>${xa.slice(1).map(_=>n`<option .selected=${_===v[1]} value=${_}>${_}</option>`)}</select>
          <select aria-label=${a("פס")} ?disabled=${this.readonly} @change=${_=>this.edit(x=>{x.schedule[e][s][y][2]=_.target.value})}>${t.bands.map(_=>n`<option .selected=${_.id===v[2]} value=${_.id}>${Q("bands",_)}</option>`)}</select>
          ${this.readonly?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת טווח")} data-tou-remove @click=${()=>this.edit(_=>{_.schedule[e][s].splice(y,1),_.schedule[e][s].length||delete _.schedule[e][s]})}></sw-button>`}
        </div>`)}
        ${this.readonly||!l.length?d:n`<div><sw-button variant="ghost" size="sm" data-tou-add=${`${e}:${s}`} @click=${()=>this.edit(v=>{((v.schedule[e]??={})[s]??=[]).push(["17:00","22:00",l[0].id])})}>${a("+ טווח שעות")}</sw-button></div>`}
      </div>`}hours(t){const e=Lr(t),s=i=>i.ranges.map(([r,o])=>`${r.split("-").reverse().join(".")}-${o.split("-").reverse().join(".")}`).join(", ");return n`<div class="card" data-tou-hours>
      <div class="hd"><b class="h3">${a("שעות לפי עונה")}</b><span class="sp"></span>
        <span class="legend">${t.bands.map(i=>n`<span><i style="background:${Ae(t,i.id)}"></i>${Q("bands",i)}</span>`)}</span></div>
      <div class="col">${t.seasons.map(i=>n`<div class="season" data-tou-season=${i.id}>
        <div class="row"><b class="h3">${Q("seasons",i)}</b><span class="mut">${b(s(i))}</span></div>
        <div class="dt">${t.day_types.map(r=>this.dayRow(t,i.id,r.id,Q("day_types",r),e))}</div>
      </div>`)}</div>
      <div class="hint" style="margin-block-start:8px">${a("כל שעה שאינה בטווח שייכת ל{band}. השעות הן שעון מקומי; טווח שעובר את חצות (22:00 עד 06:00) נספר באותו תאריך.",{band:this.bandName(t.default_band)})}</div>
    </div>`}nameEn(t,e,s,i){const r=i??"",o=jr(r);return n`<div class="en">
      <input class="ltr ${o&&!this.bad(`${t}[${e}].name_en`)?"":"err"}" dir="ltr" lang="en" maxlength=${sa} aria-label=${a("שם באנגלית")} placeholder=${a("שם באנגלית (רשות)")}
        data-tou-name-en=${`${t}:${s}`} .value=${r} ?disabled=${this.readonly} aria-invalid=${o?"false":"true"}
        @input=${l=>this.setNameEn(t,e,l.target.value)} />
      ${o?d:n`<span class="hint bad" data-tou-name-en-error>${a("שם באנגלית: אותיות לטיניות בלבד, עד {max} תווים.",{max:sa})}</span>`}
    </div>`}setNameEn(t,e,s){this.edit(i=>{const r=i[t][e];r&&(s.trim()?r.name_en=s:delete r.name_en)})}structure(t){const e=this.readonly,s=(i,r,o,l)=>n`<select class="${this.bad(r)?"err":""}" ?disabled=${e} @change=${h=>this.edit(m=>o(m,h.target.value||null))}>
      ${l?n`<option value="" .selected=${i===null}>${a("ללא שינוי")}</option>`:d}${t.day_types.map(h=>n`<option value=${h.id} .selected=${h.id===i}>${Q("day_types",h)}</option>`)}</select>`;return n`<details class="card" data-tou-structure ?open=${!!this.errorPath&&/^(seasons|bands|week|holiday|day_types|default_band)/.test(this.errorPath)}>
      <summary>${a("מבנה התעריף: עונות, פסים וימים")}</summary>
      <div class="stru">
        <div class="col">
          <b>${a("עונות")}</b>
          ${t.seasons.map((i,r)=>n`<div class="season ${this.bad(`seasons[${r}]`)}" data-tou-season-def=${i.id}>
            <div class="row"><input aria-label=${a("שם העונה")} .value=${i.name_he} ?disabled=${e} @input=${o=>this.edit(l=>{l.seasons[r].name_he=o.target.value})} />
              ${e||t.seasons.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת העונה")} @click=${()=>this.edit(o=>{const[l]=o.seasons.splice(r,1);delete o.schedule[l.id],delete o.prices[l.id]})}></sw-button>`}</div>
            ${this.nameEn("seasons",r,i.id,i.name_en)}
            ${i.ranges.map((o,l)=>n`<div class="rng"><span class="mut">${a("מ")}</span><input class="md ltr" aria-label=${a("מתאריך (חודש-יום)")} placeholder="MM-DD" .value=${o[0]} ?disabled=${e} @change=${h=>{const m=h.target.value.trim();Ea.test(m)&&this.edit(p=>{p.seasons[r].ranges[l][0]=m})}} />
              <span class="mut">${a("עד")}</span><input class="md ltr" aria-label=${a("עד תאריך (חודש-יום)")} placeholder="MM-DD" .value=${o[1]} ?disabled=${e} @change=${h=>{const m=h.target.value.trim();Ea.test(m)&&this.edit(p=>{p.seasons[r].ranges[l][1]=m})}} />
              ${e||i.ranges.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת טווח תאריכים")} @click=${()=>this.edit(h=>{h.seasons[r].ranges.splice(l,1)})}></sw-button>`}</div>`)}
            ${e?d:n`<div><sw-button variant="ghost" size="sm" @click=${()=>this.edit(o=>{o.seasons[r].ranges.push(["01-01","01-31"])})}>${a("+ טווח תאריכים")}</sw-button></div>`}
          </div>`)}
          ${e?d:n`<div><sw-button size="sm" data-tou-add-season @click=${()=>this.edit(i=>{const r=aa("season",i.seasons.map(o=>o.id));i.seasons.push({id:r,name_he:"עונה חדשה",ranges:[["01-01","01-31"]]}),i.prices[r]={}})}>${a("+ עונה")}</sw-button></div>`}
          <div class="hint">${a("העונות חייבות לכסות את כל השנה בלי חפיפה. 29 בפברואר שייך לעונה של 28 בפברואר.")}</div>
        </div>
        <div class="col">
          <b>${a("פסי תעריף")}</b>
          ${t.bands.map((i,r)=>n`<div class="row ${this.bad(`bands[${r}]`)}"><span class="sw" style="background:${Ae(t,i.id)}"></span>
            <input aria-label=${a("שם הפס")} .value=${i.name_he} data-tou-band-name=${i.id} ?disabled=${e} @input=${o=>this.edit(l=>{l.bands[r].name_he=o.target.value})} />
            ${e||i.id===t.default_band||t.bands.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת הפס")} @click=${()=>this.edit(o=>{o.bands.splice(r,1);for(const l of Object.values(o.schedule))for(const h of Object.keys(l))l[h]=l[h].filter(m=>m[2]!==i.id),l[h].length||delete l[h];for(const l of Object.values(o.prices))delete l[i.id]})}></sw-button>`}</div>
            ${this.nameEn("bands",r,i.id,i.name_en)}`)}
          ${e||t.bands.length>=8?d:n`<div><sw-button size="sm" data-tou-add-band @click=${()=>this.edit(i=>{i.bands.push({id:aa("band",i.bands.map(r=>r.id)),name_he:"פס חדש"})})}>${a("+ פס")}</sw-button></div>`}
          <div class="fld"><label>${a("שאר השעות שייכות ל")}</label><select ?disabled=${e} @change=${i=>this.edit(r=>{r.default_band=i.target.value})}>${t.bands.map(i=>n`<option value=${i.id} .selected=${i.id===t.default_band}>${Q("bands",i)}</option>`)}</select></div>
          <b>${a("סוגי ימים")}</b>
          <div class="dt" data-tou-day-types>${t.day_types.map((i,r)=>n`<span class="${this.bad(`day_types[${r}]`)}">${i.name_he}</span>${this.nameEn("day_types",r,i.id,i.name_en)}`)}</div>
          <b>${a("ימים")}</b>
          <div class="dt">${Ka.map(i=>n`<span>${Ya[i]}</span>${s(t.week[i],`week.${i}`,(r,o)=>{r.week[i]=o??r.day_types[0].id},!1)}`)}
            <span>${a("חג")}</span>${s(t.holiday,"holiday",(i,r)=>{i.holiday=r},!0)}
            <span>${a("ערב חג")}</span>${s(t.holiday_eve,"holiday_eve",(i,r)=>{i.holiday_eve=r},!0)}</div>
          <div class="hint">${a("יום שמתאים לכמה סוגים (שבת שהיא גם ערב חג) מקבל את הסוג המאוחר ברשימה:")} ${t.day_types.map(i=>Q("day_types",i)).join(` ${a("←")} `)}.</div>
        </div>
      </div>
    </details>`}render(){const t=this.definition;return t?n`<div class="tou" data-tou-editor>${this.prices(t)}${this.hours(t)}${this.structure(t)}</div>`:d}};Jt.styles=[...wt.styles,W`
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
    `];_e([k({attribute:!1})],Jt.prototype,"definition",2);_e([k({type:Boolean})],Jt.prototype,"readonly",2);_e([k()],Jt.prototype,"errorPath",2);_e([k()],Jt.prototype,"priceMode",2);_e([k({type:Number})],Jt.prototype,"vatRate",2);Jt=_e([L("elec-tou-editor")],Jt);const ii=()=>({payee:a("למי משלמים"),bank:a("בנק"),branch:a("סניף"),account:a("חשבון בנק"),phone:a("טלפון לבירורים"),link:a("קישור לתשלום"),text:a("הסבר חופשי")});function eo(t){return[t.prints&&t.app?a("הפרטים החדשים יופיעו בחשבונות שיופקו מעכשיו, ובאפליקציה בכל חשבון שעוד לא שולם."):t.prints?a("הפרטים החדשים יופיעו בחשבונות שיופקו מעכשיו."):t.app?a("הפרטים החדשים יופיעו באפליקציה בכל חשבון שעוד לא שולם."):"",t.printed?a("חשבון שכבר הופק נשאר כפי שהודפס, ולכן כדאי להודיע למי שעוד לא שילם."):"",t.told?a("הודעה על השינוי תישלח לכל מנהלי המערכת."):""].filter(Boolean)}var so=Object.defineProperty,ao=Object.getOwnPropertyDescriptor,Vs=(t,e,s,i)=>{for(var r=i>1?void 0:i?ao(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&so(e,s,r),r};const io=["branch","account","link"];let De=class extends vt{constructor(){super(...arguments),this.changes=[],this.effects=[]}value(t,e,s){return e?n`<bdi dir=${io.includes(t.field)?"ltr":"auto"}>${e}</bdi>`:n`<span class="none">${s}</span>`}render(){const t=ii();return n`<ul>${this.changes.map(e=>n`<li data-change=${e.field}><b>${t[e.field]}</b>
      <div><small>${a("עכשיו")}</small> ${this.value(e,e.from,a("לא רשום"))}</div>
      <div class="will"><small>${a("אחרי השינוי")}</small> ${this.value(e,e.to,a("יימחק"))}</div></li>`)}</ul>
      ${this.effects.length?n`<p>${this.effects.join(" ")}</p>`:d}`}};De.styles=W`
    :host { display: block; color: var(--sw-text); font-size: var(--sw-fs-md); line-height: 1.45; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: 1fr 1fr; gap: 0 var(--sw-s-4); padding-block: var(--sw-s-2); border-block-end: thin solid var(--sw-border); }
    li:first-child { padding-block-start: 0; }
    b { grid-column: 1 / -1; font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    div { min-inline-size: 0; overflow-wrap: anywhere; }
    small { display: block; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .will { font-weight: var(--sw-fw-semibold); }
    .none { font-weight: var(--sw-fw-regular, normal); color: var(--sw-text-2); }
    bdi { font-variant-numeric: tabular-nums; white-space: pre-line; }
    p { margin: var(--sw-s-3) 0 0; }
  `;Vs([k({attribute:!1})],De.prototype,"changes",2);Vs([k({attribute:!1})],De.prototype,"effects",2);De=Vs([L("pay-change")],De);const ro=(t,e)=>ts({heading:a("לשנות את פרטי התשלום?"),body:n`<pay-change .changes=${t} .effects=${eo(e)}></pay-change>`,confirmLabel:a("אישור השינוי"),focusCancel:!0});function Oa(t){const e=(t??"").trim(),s=/^(-?)(\d*)(?:\.(\d*))?$/.exec(e);if(!s||!s[2]&&!s[3])return e;const i=(s[2]??"").replace(/^0+(?=\d)/,"")||"0",r=(s[3]??"").replace(/0+$/,""),o=r?`${i}.${r}`:i;return o==="0"?"0":`${s[1]}${o}`}function no(t,e){return t.versions.length?t.versions.filter(i=>i.effective_from<=e).sort((i,r)=>i.effective_from<r.effective_from?1:-1)[0]??null:t.current&&t.current.effective_from<=e?t.current:null}const Sa=t=>JSON.stringify(t??null);function oo(t,e,s,i){const r=s??no(t,e.from),o=t.kind==="tou";return!r||e.mode!==r.price_mode||(o?Sa(i)!==Sa(r.definition):Oa(e.price)!==Oa(r.price))||s!==null&&e.from!==s.effective_from?"version":e.name.trim()!==t.name?"rename":"nothing"}function lo(t,e){const s=t.slice().sort((h,m)=>h.effective_from<m.effective_from?1:h.effective_from>m.effective_from?-1:0),i=e?s.find(h=>h.id===e.id)??e:null,r=s.filter(h=>!i||h.effective_from>i.effective_from).reverse(),o=i?s.filter(h=>h.effective_from<i.effective_from):[],l=o.map((h,m)=>({...h,until:Te((m===0?i:o[m-1]).effective_from,-1)}));return{current:i,scheduled:r,past:l}}const Pa=t=>t.used===!1;var co=Object.defineProperty,ho=Object.getOwnPropertyDescriptor,T=(t,e,s,i)=>{for(var r=i>1?void 0:i?ho(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&co(e,s,r),r};const Ma=/^\d+(\.\d+)?$/,Ca=/^#[0-9a-fA-F]{6}$/,po=t=>{const e=[1,3,5].map(s=>parseInt(t.slice(s,s+2),16)/255).map(s=>s<=.03928?s/12.92:((s+.055)/1.055)**2.4);return .2126*e[0]+.7152*e[1]+.0722*e[2]};function za(t){const e=t.current?.definition;return e?`${e.bands.map(s=>Q("bands",s,t.current?.names_en)).join(" / ")} · ${a("{n} עונות",{n:e.seasons.length})}`:a("לפי שעות")}let K=class extends wt{constructor(){super(...arguments),this.st="loading",this.tariffs=[],this.vat=null,this.settings=null,this.tOpen=!1,this.tEdit=null,this.tf={name:"",price:"",mode:"ex_vat",from:""},this.tErr={},this.tVer=null,this.tPlan=null,this.tKind="fixed",this.tDef=null,this.tErrPath="",this.tSource="",this.vOpen=!1,this.vf={rate:"",from:""},this.vErr={},this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{const t=w();[this.tariffs,this.vat,this.settings]=await Promise.all([t.listTariffs(),t.getVat(),t.getSettings().catch(()=>null)]),this.st="ready"}catch(t){this.st=Bs(t)?"forbidden":"error"}}rate(){return this.vat?.current?Number(this.vat.current.rate_percent)/100:0}tariffColumns(){const t=s=>s.current?.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ"),e=s=>this.derived(s.current?.price??"0",s.current?.price_mode??"ex_vat");return[{key:"name",label:a("שם"),render:s=>n`<b>${s.name}</b>${s.kind==="tou"?n` <span class="chip" data-tone="info" data-nodot>${a("לפי שעות")}</span>`:d}`},{key:"price",label:a("מחיר שהוזן"),align:"end",render:s=>s.kind==="tou"?n`<span class="mut">${za(s)}</span>`:n`<span class="num">${at(s.current?.price??0)} ₪</span>`},{key:"mode",label:a("הוזן"),render:s=>t(s)},{key:"ex",label:a("לפני מע״מ"),kind:"num",render:s=>s.kind==="tou"?"-":`${at(e(s).ex)} ₪`},{key:"inc",label:a("כולל מע״מ"),kind:"num",render:s=>s.kind==="tou"?"-":`${at(e(s).inc)} ₪`},{key:"from",label:a("בתוקף מ"),render:s=>n`<span class="num">${N(s.current?.effective_from??"")}</span>`},{key:"used",label:a("חשבונות"),render:s=>String(s.used_by)}]}derived(t,e){const s=Number(t)||0,i=this.rate();return e==="ex_vat"?{ex:s,vat:s*i,inc:s*(1+i)}:{ex:s/(1+i),vat:s-s/(1+i),inc:s}}openTariff(t){this.tEdit=t,this.tf=t?.current?{name:t.name,price:t.current.price??"",mode:t.current.price_mode,from:Et()}:{name:"",price:"",mode:this.settings?.default_price_mode??"ex_vat",from:Et()},this.tKind=t?.kind==="tou"?"tou":"fixed",this.tDef=t?.kind==="tou"&&t.current?.definition?He(t.current.definition):null,this.tSource="",this.tErrPath="",this.tErr={},this.tVer=null,this.tPlan=null,this.error="",this.tOpen=!0}async setKind(t){if(!(this.tEdit||this.tKind===t)&&(this.tKind=t,this.tErrPath="",this.error="",t==="tou"&&!this.tDef))try{const e=(await w().touTemplates())[0];this.tDef=He(e?.definition??ia()),this.tSource=e?Ar(e.source_he,e.source_en):""}catch(e){this.tDef=ia(),this.error=B(e)}}editVersion(t){this.tEdit&&(this.tVer=t,this.tPlan=null,this.tErr={},this.tErrPath="",this.error="",this.tf={name:this.tEdit.name,price:t.price??"",mode:t.price_mode,from:t.effective_from},t.definition&&(this.tDef=He(t.definition)))}setTf(t){this.tf={...this.tf,...t},this.tPlan=null}planText(t){const e=s=>s.price===null?s.price_mode==="inc_vat"?a("מחירים לפי שעות כולל מע״מ"):a("מחירים לפי שעות לפני מע״מ"):`${at(s.price)} ₪ ${s.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ")}`;return`${e(t.old)} ← ${e(t.new)}. ${t.message_he}`}async saveTariff(){const t=this.tf,e=this.tKind==="tou",s={};if(t.name.trim()||(s.name=a("צריך לתת שם לתעריף")),!e&&(!Ma.test(t.price)||Number(t.price)<=0)&&(s.price=a("המחיר חייב להיות מספר גדול מאפס")),rt(t.from)||(s.from=a("צריך לבחור תאריך")),this.tErr=s,!(Object.keys(s).length||this.busy||e&&!this.tDef)){this.busy=!0,this.error="",this.tErrPath="";try{const i={name:t.name.trim(),price:e?"":t.price,price_mode:t.mode,effective_from:t.from,definition:e?this.tDef:null};if(this.tEdit){const r=oo(this.tEdit,t,this.tVer,e?this.tDef:null);if(r==="rename")await w().renameTariff(this.tEdit.id,i.name);else if(r==="version"){const o=await w().correctTariffVersion(this.tEdit.id,i,{replaceId:this.tVer?.id??null,base:this.tVer,confirm:!!this.tPlan});if(!o.applied&&o.plan){this.tPlan=o.plan;return}}}else await w().createTariff(i);this.tPlan=null,this.tOpen=!1,this.tariffs=await w().listTariffs()}catch(i){const r=fe(i);Object.keys(r).length?this.tErr=r:this.error=B(i);const o=xi(i)[0];o&&(o.field==="definition"||o.field.startsWith("definition."))&&(this.tErrPath=o.field.replace(/^definition\.?/,""))}finally{this.busy=!1}}}async saveVat(){const t={};if((!Ma.test(this.vf.rate)||Number(this.vf.rate)>50)&&(t.rate_percent=a("שיעור המע״מ חייב להיות בין 0 ל-50")),rt(this.vf.from)||(t.effective_from=a("צריך לבחור תאריך")),this.vErr=t,!(Object.keys(t).length||this.busy)){this.busy=!0,this.error="";try{this.vat=await w().addVat(this.vf.rate,this.vf.from),this.vOpen=!1}catch(e){const s=fe(e);Object.keys(s).length?this.vErr=s:this.error=B(e)}finally{this.busy=!1}}}async deleteVat(t){if(!(this.busy||!Pa(t)||!j().manage||!await ts({heading:a("מחיקת שיעור המע״מ"),body:a("למחוק את שיעור המע״מ {r}% מ-{d}? אף חיוב לא השתמש בו.",{r:t.rate_percent,d:N(t.effective_from)}),confirmLabel:a("מחיקה"),danger:!0}))){this.busy=!0,this.error="";try{this.vat=await w().deleteVat(t.id)}catch(s){this.error=B(s);try{this.vat=await w().getVat()}catch{}}finally{this.busy=!1}}}vatDel(t,e){return!e||!Pa(t)?d:n`<sw-button variant="ghost" size="sm" data-vat-delete=${t.id} ?disabled=${this.busy} description=${`${a("מחיקת שיעור המע״מ")} ${t.rate_percent}% ${a("מ-")}${N(t.effective_from)}`} @click=${()=>void this.deleteVat(t)}>${a("מחיקה")}</sw-button>`}async setMode(t){if(!(!this.settings||!j().manage||this.settings.default_price_mode===t))try{this.settings=await w().saveSettings(this.settings.revision,{default_price_mode:t}),this.error=""}catch(e){this.error=B(e)}}render(){const t=j();if(!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-prices" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה למחירים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-prices" data-state="loading">${gt(4)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-prices" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה למחירים"))}</div>`;if(this.st==="error")return n`<div class="page" data-elec="settings-prices" data-state="error">${C("error","warning",a("לא ניתן לטעון את המחירים"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;const{current:e,scheduled:s,past:i}=lo(this.vat?.items??[],this.vat?.current),r=t.manage,o=this.derived(this.tf.price,this.tf.mode),l=this.settings?.default_price_mode??"ex_vat";return n`<div class="page" data-elec="settings-prices" data-state="ready">
      ${this.error&&!this.tOpen&&!this.vOpen?z("err",this.error):d}
      ${e?d:z("warn",a("לא הוגדר שיעור מע״מ. בלי שיעור אי אפשר להפיק חיובים."))}
      <div class="cols side-l">
        <div class="card ${this.phone?"":"flush"}"><div class="hd"><b class="h3">${a("תעריפים")}</b><span class="sp"></span>${r?n`<sw-button variant="primary" size="sm" data-new-tariff @click=${()=>this.openTariff(null)}>${a("+ תעריף")}</sw-button>`:d}</div>
          ${this.tariffs.length?this.phone?n`<div class="list" data-tariffs>${this.tariffs.map(h=>n`<button type="button" class="li" data-tariff-row=${h.id} data-kind=${h.kind} ?disabled=${!r} @click=${()=>r&&this.openTariff(h)}><div class="grow"><div class="t1">${h.name}</div><div class="t2">${h.kind==="tou"?n`${za(h)} · `:d}${h.current?.price_mode==="inc_vat"?a("הוזן כולל מע״מ"):a("הוזן לפני מע״מ")} · ${a("מ-")}${b(N(h.current?.effective_from??""))}</div></div>${h.kind==="tou"?n`<span class="chip c-acc nodot">${a("לפי שעות")}</span>`:n`<b class="num">${at(h.current?.price??0)} ₪</b>`}</button>`)}</div>`:n`<sw-table bare class="t" data-tariffs ?static-rows=${!r} .columns=${this.tariffColumns()} .rows=${this.tariffs}
                  .rowAttrs=${h=>({"data-tariff-row":String(h.id),"data-kind":String(h.kind)})}
                  @row-select=${r?h=>this.openTariff(h.detail.row):d}></sw-table>`:C("empty","bolt",a("אין תעריפים עדיין"),r?{label:a("+ תעריף"),primary:!0,run:()=>this.openTariff(null)}:void 0)}
        </div>
        <div class="col">
          <div class="card" data-card="vat"><div class="hd"><b class="h3">${a("שיעור מע״מ")}</b><span class="sp"></span>${r?n`<sw-button size="sm" data-new-vat @click=${()=>{this.vf={rate:"",from:Et()},this.vErr={},this.error="",this.vOpen=!0}}>${a("+ שיעור חדש")}</sw-button>`:d}</div>
            ${e?n`<div class="row" style="align-items:baseline"><span style="font-size:var(--sw-fs-3xl);font-weight:700" data-vat-rate>${b(e.rate_percent+"%")}</span><span class="mut">${a("מ-")}${b(N(e.effective_from))}</span><span class="sp"></span>${this.vatDel(e,r)}</div>`:n`<div class="mut">${a("לא הוגדר")}</div>`}
            ${s.map(h=>n`<div class="ver" style="margin-block-start:var(--sw-s-2)" data-vat-scheduled=${h.id}><span class="num">${h.rate_percent}%</span><span>${a("מ-")}${b(N(h.effective_from))}</span><span class="chip c-acc nodot">${a("מתוכנן")}</span><span class="sp"></span>${this.vatDel(h,r)}</div>`)}
            ${i.map(h=>n`<div class="ver" style="margin-block-start:var(--sw-s-2)" data-vat-past=${h.id}><span class="num">${h.rate_percent}%</span><span>${a("עד")} ${b(N(h.until))}</span><span class="sp"></span>${this.vatDel(h,r)}</div>`)}</div>
          <div class="card" data-card="mode"><div class="hd"><b class="h3">${a("ברירת מחדל להזנת מחיר")}</b></div><div class="list" role="radiogroup" aria-label=${a("ברירת מחדל להזנת מחיר")}>
            ${["ex_vat","inc_vat"].map(h=>n`<label class="li ${l===h?"sel":""}"><input type="radio" name="mode" data-default-mode=${h} .checked=${l===h} ?disabled=${!r} @change=${()=>void this.setMode(h)} /><span class="ind"></span><div class="grow t1">${h==="ex_vat"?a("לפני מע״מ"):a("כולל מע״מ")}</div></label>`)}</div></div>
        </div>
      </div>
      <elec-dialog heading=${this.tEdit?a("עריכת תעריף"):a("תעריף חדש")} ?open=${this.tOpen} ?wide=${this.tKind==="tou"} data-dialog="tariff" @close=${()=>this.tOpen=!1}>
        <div class="form">
          <sw-field class="fld wide" label=${a("שם התעריף")}><input id="tn" class="${this.tErr.name?"err":""}" aria-invalid=${this.tErr.name?"true":"false"} data-tariff-name .value=${this.tf.name} @input=${h=>this.setTf({name:h.target.value})} />${this.tErr.name?n`<div class="msg" role="alert" slot="message">${this.tErr.name}</div>`:d}</sw-field>
          ${this.tEdit?d:n`<div class="fld wide"><span class="lbl">${a("סוג התעריף")}</span><sw-segmented label=${a("סוג התעריף")} value=${this.tKind} @change=${h=>void this.setKind(h.detail.value)}
        .options=${[{value:"fixed",label:a("מחיר קבוע"),attrs:{"data-tariff-kind":"fixed"}},{value:"tou",label:a("לפי שעות (תעו״ז)"),attrs:{"data-tariff-kind":"tou"}}]}></sw-segmented></div>`}
          ${this.tKind==="fixed"?n`<sw-field class="fld" label=${a("מחיר לקוט״ש")} unit="₪"><input id="tp" class="ltr ${this.tErr.price?"err":""}" aria-invalid=${this.tErr.price?"true":"false"} data-tariff-price inputmode="decimal" .value=${this.tf.price} @input=${h=>this.setTf({price:h.target.value})} />${this.tErr.price?n`<div class="msg" role="alert" slot="message">${this.tErr.price}</div>`:d}</sw-field>`:d}
          <div class="fld"><span class="lbl">${this.tKind==="tou"?a("המחירים שהוזנו"):a("המחיר שהוזן")}</span><sw-segmented label=${a("סוג מחיר")} value=${this.tf.mode} @change=${h=>this.setTf({mode:h.detail.value})}
        .options=${[{value:"ex_vat",label:a("לפני מע״מ"),attrs:{"data-tariff-mode":"ex_vat"}},{value:"inc_vat",label:a("כולל מע״מ"),attrs:{"data-tariff-mode":"inc_vat"}}]}></sw-segmented></div>
          <sw-field class="fld" label=${a("בתוקף מתאריך")}><input id="tf" type="date" lang=${It()} class="ltr ${this.tErr.effective_from?"err":""}" aria-invalid=${this.tErr.effective_from?"true":"false"} data-tariff-from .value=${this.tf.from} @change=${h=>this.setTf({from:h.target.value})} />${this.tErr.effective_from?n`<div class="msg" role="alert" slot="message">${this.tErr.effective_from}</div>`:d}</sw-field>
        </div>
        ${this.tKind==="fixed"&&e?n`<div class="card soft" data-tariff-derived><dl class="kv"><dt>${a("לפני מע״מ")}</dt><dd>${b(at(o.ex)+" ₪")}</dd><dt>${a("מע״מ")} ${b(e.rate_percent+"%")}</dt><dd>${b(at(o.vat)+" ₪")}</dd><dt>${a("כולל מע״מ")}</dt><dd>${b(at(o.inc)+" ₪")}</dd></dl></div>`:d}
        ${this.tKind==="tou"&&this.tSource&&!this.tEdit?z("info",this.tSource):d}
        ${this.tKind==="tou"&&this.tDef?n`<elec-tou-editor .definition=${this.tDef} .priceMode=${this.tf.mode} .vatRate=${e?Number(e.rate_percent)/100:null} .errorPath=${this.tErrPath}
            @tou-change=${h=>{this.tDef=h.detail,this.tPlan=null,this.tErrPath=""}}></elec-tou-editor>`:d}
        ${this.tEdit&&this.tEdit.versions.length?n`<b class="h3">${a("גרסאות")}</b><div class="list" data-tariff-versions>${this.tEdit.versions.map(h=>n`<div class="ver" data-version=${h.id} aria-current=${this.tVer?.id===h.id?"true":"false"}><span class="num">${h.definition?a("לפי שעות"):`${at(h.price??0)} ₪`}</span><span>${h.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ")} · ${a("מ-")}${b(N(h.effective_from))}</span>${j().manage?n`<button type="button" class="btn ghost sm" data-version-edit=${h.id} aria-label=${a("תיקון המחיר")} @click=${()=>this.editVersion(h)}>${a("תיקון")}</button>`:d}</div>`)}</div>`:d}
        ${this.tPlan?z("warn",this.planText(this.tPlan)):d}
        ${this.error?z("err",this.error):d}
        <sw-button variant="primary" slot="actions" data-save ?disabled=${this.busy} @click=${()=>void this.saveTariff()}>${this.tPlan?a("אישור והחלפה"):this.tVer?a("שמירת תיקון"):a("שמירה")}</sw-button>
        <sw-button slot="actions" @click=${()=>this.tOpen=!1}>${a("ביטול")}</sw-button>
      </elec-dialog>
      <elec-dialog heading=${a("שיעור מע״מ חדש")} ?open=${this.vOpen} data-dialog="vat" @close=${()=>this.vOpen=!1}>
        <div class="form">
          <sw-field class="fld" label=${a("שיעור")} unit="%"><input id="vr" class="ltr ${this.vErr.rate_percent?"err":""}" aria-invalid=${this.vErr.rate_percent?"true":"false"} data-vat-input inputmode="decimal" .value=${this.vf.rate} @input=${h=>this.vf={...this.vf,rate:h.target.value}} />${this.vErr.rate_percent?n`<div class="msg" role="alert" slot="message">${this.vErr.rate_percent}</div>`:d}</sw-field>
          <sw-field class="fld" label=${a("בתוקף מתאריך")}><input id="vf" type="date" lang=${It()} class="ltr ${this.vErr.effective_from?"err":""}" aria-invalid=${this.vErr.effective_from?"true":"false"} data-vat-from .value=${this.vf.from} @change=${h=>this.vf={...this.vf,from:h.target.value}} />${this.vErr.effective_from?n`<div class="msg" role="alert" slot="message">${this.vErr.effective_from}</div>`:d}</sw-field>
        </div>
        ${this.error?z("err",this.error):d}
        <sw-button variant="primary" slot="actions" data-save ?disabled=${this.busy} @click=${()=>void this.saveVat()}>${a("שמירה")}</sw-button>
        <sw-button slot="actions" @click=${()=>this.vOpen=!1}>${a("ביטול")}</sw-button>
      </elec-dialog>
    </div>`}};T([c()],K.prototype,"st",2);T([c()],K.prototype,"tariffs",2);T([c()],K.prototype,"vat",2);T([c()],K.prototype,"settings",2);T([c()],K.prototype,"tOpen",2);T([c()],K.prototype,"tEdit",2);T([c()],K.prototype,"tf",2);T([c()],K.prototype,"tErr",2);T([c()],K.prototype,"tVer",2);T([c()],K.prototype,"tPlan",2);T([c()],K.prototype,"tKind",2);T([c()],K.prototype,"tDef",2);T([c()],K.prototype,"tErrPath",2);T([c()],K.prototype,"tSource",2);T([c()],K.prototype,"vOpen",2);T([c()],K.prototype,"vf",2);T([c()],K.prototype,"vErr",2);T([c()],K.prototype,"busy",2);T([c()],K.prototype,"error",2);K=T([L("elec-settings-prices")],K);function uo(t,e,s,i){const r=Et();return{schema:"arx.energy.bill_snapshot/1",doc:{title_he:"חשבון צריכת חשמל ודרישת תשלום",subtitle_he:"אינו חשבונית מס",is_tax_invoice:!1},bill:{id:"",number:"2026-09-0001",revision:1,replaces:null,state:"issued",issue_date:r,due_date:e.mode==="net_days"?Te(r,e.days):`${r.slice(0,7)}-${String(e.day_of_month).padStart(2,"0")}`,expected_due_date:null,payment_terms:{mode:e.mode,days:e.days,day_of_month:e.day_of_month}},period:{from:"2026-09-01",to:"2026-09-30",days:30},business:{...t,logo:s?{sha256:"x",mime:"image/png"}:null},customer:{id:"c",customer_number:"0001",name:"לקוח לדוגמה",address:"רחוב הדוגמה 12, עיר לדוגמה",phone:"",email:"",tax_id:""},account:{id:"a",name:"חשבון לדוגמה",tariff:{id:"t",name:"תעריף"},formula:{text:"[מונה]",sentence_he:"מונה לדוגמה"}},meters:[{meter_id:"m",name:"מונה לדוגמה",coefficient:"1",start:{at:"2026-09-01T00:00:00Z",reading_kwh:"1000.00",kind:"reading"},end:{at:"2026-09-30T23:59:00Z",reading_kwh:"1776.20",kind:"reading"},consumption_kwh:"776.20",contribution_kwh:"776.20"}],lines:[{from:"2026-09-01",to:"2026-09-30",kwh:"776.20",price_entered:"0.5430",price_mode:"ex_vat",unit_price_ex_vat:"0.5430",amount_ex_vat:"421.48",vat_rate_percent:"18",vat_amount:"75.87",total:"497.35"}],totals:{currency:"ILS",kwh:"776.20",amount_ex_vat:"421.48",vat_amount:"75.87",total:"497.35",vat_breakdown:[{rate_percent:"18",base:"421.48",vat:"75.87"}],price_mode_note_he:null},notes:[],history:{current:null,previous:[],same_period_last_year:null},meta:{software_version:"",computed_at:""},...i?{how_to_pay:i}:{}}}const mo=()=>[["ask",a("חלון אישור")],["ask_and_tell",a("חלון אישור והודעה למנהלי המערכת")],["log",a("רישום ביומן בלבד")]].map(([t,e])=>({value:t,label:e,attrs:{"data-pay-confirm":t}}));let ct=class extends wt{constructor(){super(...arguments),this.st="loading",this.s=null,this.biz={name:"",registration_no:"",address:"",phone:"",email:"",accent_color:"#2767ed",footer_note:""},this.terms={mode:"net_days",days:14,day_of_month:15},this.delay="6",this.how=null,this.errs={},this.busy=!1,this.error="",this.ok=!1,this.unconfirmed=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{this.apply(await w().getSettings()),this.st="ready"}catch(t){this.st=Bs(t)?"forbidden":"error"}}apply(t){this.s=t,this.biz={...t.business},this.terms={...t.payment_terms},this.delay=String(t.auto.delay_hours),this.how=Br(t.how_to_pay),this.ask=t.pay_confirm,this.onPaper=t.pay_on_paper}keepEdits(t){this.s=t}validate(){const t={};return this.biz.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.biz.email)&&(t.email=a("כתובת דוא״ל לא תקינה")),Ca.test(this.biz.accent_color)?po(this.biz.accent_color)>.6&&(t.accent_color=a("הצבע בהיר מדי להדפסה")):t.accent_color=a("צבע לא תקין"),this.terms.mode==="net_days"&&!(Number.isInteger(this.terms.days)&&this.terms.days>=0&&this.terms.days<=120)&&(t.days=a("מספר הימים חייב להיות בין 0 ל-120")),this.terms.mode==="day_of_month"&&!(Number.isInteger(this.terms.day_of_month)&&this.terms.day_of_month>=1&&this.terms.day_of_month<=31)&&(t.day_of_month=a("היום בחודש חייב להיות בין 1 ל-31")),(!/^\d+$/.test(this.delay)||Number(this.delay)>72)&&(t.delay_hours=a("ההשהיה חייבת להיות בין 0 ל-72 שעות")),this.how&&!Fr(this.how.link.trim())&&(t["how_to_pay.link"]=a("הקישור חייב להתחיל ב־https ולהיות כתובת של אתר")),this.errs=t,!Object.keys(t).length}async save(){if(!(!this.s||this.busy||!this.validate())){this.busy=!0,this.error="",this.ok=!1,this.unconfirmed=!1;try{const t=await this.put(this.s);t&&this.apply(t),this.ok=!!t,this.unconfirmed=!t}catch(t){const e=fe(t);Object.keys(e).length?this.errs=e:this.error=B(t)}finally{this.busy=!1}}}async put(t){const e={business:this.biz,payment_terms:this.terms,auto:{delay_hours:Number(this.delay)},...qr(this.how,t.how_to_pay,this.ask,t.pay_confirm),...this.onPaper===t.pay_on_paper?{}:{pay_on_paper:this.onPaper}};let s={};for(;;)try{return await w().saveSettings(t.revision,{...e,...s})}catch(i){const r=Hr(i);if(!r)throw i;if(this.busy=!1,!await ro(r.changes,{prints:!!this.onPaper,printed:!!t.pay_on_paper,app:Es(),told:t.pay_confirm==="ask_and_tell"}))return null;this.busy=!0,s={pay_confirmed:r.confirm}}}async logo(t){if(t){if(this.error="",!/^image\/(png|jpeg)$/.test(t.type)||t.size>1024*1024){this.error=a("הלוגו חייב להיות PNG או JPEG עד 1MB.");return}try{await w().uploadLogo(t),this.keepEdits(await w().getSettings())}catch(e){this.error=B(e)}}}async removeLogo(){try{await w().removeLogo(),this.keepEdits(await w().getSettings())}catch(t){this.error=B(t)}}fld(t,e,s={}){const i=this.errs[t];return n`<sw-field class="fld ${s.wide?"wide":""}" label=${e}>
      ${s.area?n`<textarea id="b-${t}" name=${t} .value=${this.biz[t]} @input=${r=>this.biz={...this.biz,[t]:r.target.value}}></textarea>`:n`<input id="b-${t}" name=${t} class="${s.ltr?"ltr":""} ${i?"err":""}" aria-invalid=${i?"true":"false"} .value=${this.biz[t]} @input=${r=>{this.biz={...this.biz,[t]:r.target.value},this.errs={...this.errs,[t]:""}}} />`}
      ${i?n`<div class="msg" role="alert" slot="message" data-field-error=${t}>${i}</div>`:d}</sw-field>`}howFld(t,e,s={}){const i=this.how,r=`how_to_pay.${t}`,o=this.errs[r],l=h=>{this.how={...i,[t]:h.target.value},this.errs={...this.errs,[r]:""}};return n`<sw-field class="fld ${s.wide?"wide":""}" label=${e}>
      ${t==="text"?n`<textarea id="h-text" name="how-text" rows="4" maxlength=${ra.text} .value=${i.text} @input=${l}></textarea>`:n`<input id="h-${t}" name="how-${t}" autocomplete="off" maxlength=${ra[t]} class="${s.ltr?"ltr":""} ${o?"err":""}" aria-invalid=${o?"true":"false"} .value=${i[t]} @input=${l} />`}
      ${o?n`<div class="msg" role="alert" slot="message" data-field-error=${r}>${o}</div>`:d}</sw-field>`}howBlock(t,e){const s=Es();if(!this.how||!t||!s&&this.onPaper===void 0)return d;const i=t.updated_at?qs(t.updated_at):"",r=ii();return n`<div class="wide" role="group" aria-labelledby="hp" data-how style="border-block-start:thin solid var(--sw-border);padding-block-start:var(--sw-s-4);margin-block-start:var(--sw-s-1)">
      <b class="h3" id="hp">${a("איך משלמים")}</b>
      <div class="mut" style="margin-block:var(--sw-s-1) var(--sw-s-3)">${s?a("הדייר רואה את זה באפליקציה, בכל חשבון חשמל ומים שעוד לא שולם. שדה ריק לא מוצג."):a("הפרטים לחשבונות החשמל והמים המודפסים. שדה ריק לא מוצג.")}</div>
      <div class="form">${this.howFld("payee",r.payee)}${this.howFld("bank",r.bank)}${this.howFld("branch",r.branch,{ltr:!0})}${this.howFld("account",r.account,{ltr:!0})}
        ${this.howFld("phone",r.phone,{ltr:!0})}${this.howFld("link",r.link,{ltr:!0})}${this.howFld("text",r.text,{wide:!0})}
        ${this.onPaper===void 0?d:n`<div class="fld wide" data-pay-paper><sw-toggle label=${a("להדפיס בחשבון עצמו")} ?checked=${this.onPaper} ?disabled=${!e} @change=${o=>this.onPaper=Ha(o)}></sw-toggle>
          <div class="mut">${a("כל חשבון נושא את הפרטים כפי שהיו ביום ההפקה. בחשבון שכבר הופק לא משתנה דבר.")}</div></div>`}
        ${this.ask?n`<div class="fld wide"><span class="lbl">${a("כשמשנים את פרטי התשלום")}</span>
          <sw-chip-choice label=${a("כשמשנים את פרטי התשלום")} value=${this.ask} ?disabled=${!e} .options=${mo()} @change=${o=>this.ask=o.detail.value}></sw-chip-choice>
          <div class="mut">${a("כל שינוי נרשם ביומן, גם שינוי של ההגדרה הזאת.")}</div></div>`:d}</div>
      ${i?n`<div class="mut" style="margin-block-start:var(--sw-s-3)" data-how-updated>${t.updated_by?a("עודכן ב־{when} על ידי {who}",{when:i,who:t.updated_by}):a("עודכן ב־{when}",{when:i})}</div>`:d}</div>`}render(){const t=j();if(!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-business" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לפרטי העסק"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-business" data-state="loading">${gt(4)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-business" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה לפרטי העסק"))}</div>`;if(this.st==="error"||!this.s)return n`<div class="page" data-elec="settings-business" data-state="error">${C("error","warning",a("לא ניתן לטעון את ההגדרות"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;const e=t.manage,s=this.s,i=s.logo?w().logoUrl(s.logo.sha256):"",r=Ei("accent","light",8),o=this.terms;return n`<div class="page" data-elec="settings-business" data-state="ready">
      <div class="cols side-l"><div class="card" style="min-inline-size:0"><fieldset style="border:0;margin:0;padding:0;min-inline-size:0" ?disabled=${!e}><div class="form">
        <div class="fld wide"><span class="lbl">${a("לוגו")}</span><div class="row">
          <div class="chip c-mut nodot" style="inline-size:96px;block-size:96px;padding:0;justify-content:center;border-radius:var(--sw-r-lg);overflow:hidden" data-logo>${i?n`<img src=${i} alt=${a("לוגו")} style="max-inline-size:100%;max-block-size:100%" />`:n`<span class="mut">${a("אין לוגו")}</span>`}</div>
          <div><label class="btn" style="cursor:pointer">${s.logo?a("החלפה"):a("העלאת לוגו")}<input type="file" accept="image/png,image/jpeg" data-logo-input style="position:absolute;inline-size:1px;block-size:1px;opacity:0" @change=${l=>void this.logo(l.target.files?.[0])} /></label>
            ${s.logo?n` <sw-button variant="ghost" data-logo-remove @click=${()=>void this.removeLogo()}>${a("הסרה")}</sw-button>`:d}<div class="mut" style="margin-block-start:6px">${a("PNG או JPEG, עד 1MB")}</div></div></div></div>
        ${this.fld("name",a("שם העסק"),{wide:!0})}${this.fld("registration_no",a("ח.פ. / ע.מ."),{ltr:!0})}${this.fld("phone",a("טלפון"),{ltr:!0})}${this.fld("address",a("כתובת"),{wide:!0})}${this.fld("email",a("דוא״ל"),{ltr:!0})}
        <div class="fld"><span class="lbl" id="acc">${a("צבע המותג")}</span><div class="row" role="group" aria-labelledby="acc" data-accent>
          ${r.map(l=>n`<button type="button" class="tok swatch" data-swatch=${l} aria-label=${a("צבע {c}",{c:l})} aria-pressed=${this.biz.accent_color.toLowerCase()===l} style="background:${l};border:2px solid ${this.biz.accent_color.toLowerCase()===l?"var(--sw-text)":"transparent"}" @click=${()=>this.biz={...this.biz,accent_color:l}}></button>`)}
          <input type="color" data-accent-color aria-label=${a("בחירה חופשית של צבע")} .value=${Ca.test(this.biz.accent_color)?this.biz.accent_color:"#2767ed"} @input=${l=>this.biz={...this.biz,accent_color:l.target.value}} /></div>
          ${this.errs.accent_color?n`<div class="msg" role="alert" data-field-error="accent_color">${this.errs.accent_color}</div>`:d}</div>
        ${this.fld("footer_note",a("הערה קבועה בתחתית החיוב"),{wide:!0,area:!0})}
        <div class="fld wide"><span class="lbl">${a("מספור חיובים")}</span><div class="row" data-numbering style="padding:8px 12px;border:1px solid var(--sw-border-strong);border-radius:var(--sw-r-sm)"><span class="num">${s.numbering.format}</span><span class="sp"></span><span class="mut">${a("שנה-חודש-מספר לקוח, למשל")} ${b("2026-12-0001")}</span></div></div>
        <div class="fld wide"><span class="lbl" id="pt">${a("תנאי תשלום")}</span><div class="row"><sw-segmented label=${a("תנאי תשלום")} value=${o.mode} @change=${l=>this.terms={...o,mode:l.detail.value}}
        .options=${[{value:"net_days",label:a("ימים מיום ההפקה"),attrs:{"data-terms":"net_days"}},{value:"day_of_month",label:a("יום קבוע בחודש"),attrs:{"data-terms":"day_of_month"}}]}></sw-segmented>
          ${o.mode==="net_days"?n`<sw-field class="terms-n" style="inline-size:132px" unit=${a("ימים")}><input class="ltr ${this.errs.days?"err":""}" data-days type="number" min="0" max="120" aria-label=${a("ימים לתשלום")} aria-invalid=${this.errs.days?"true":"false"} .value=${String(o.days)} @input=${l=>this.terms={...o,days:Number(l.target.value)}} /></sw-field>`:n`<sw-field class="terms-n" style="inline-size:132px" unit=${a("בחודש")}><input class="ltr ${this.errs.day_of_month?"err":""}" data-day-of-month type="number" min="1" max="31" aria-label=${a("יום בחודש")} aria-invalid=${this.errs.day_of_month?"true":"false"} .value=${String(o.day_of_month)} @input=${l=>this.terms={...o,day_of_month:Number(l.target.value)}} /></sw-field>`}</div>
          ${this.errs.days||this.errs.day_of_month?n`<div class="msg" role="alert" data-field-error="terms">${this.errs.days||this.errs.day_of_month}</div>`:d}</div>
        <sw-field class="fld wide delay" style="max-inline-size:340px" label=${a("יצירת טיוטה אוטומטית")} unit=${a("שעות אחרי סוף התקופה")}><input id="dl" class="ltr ${this.errs.delay_hours?"err":""}" aria-invalid=${this.errs.delay_hours?"true":"false"} data-delay type="number" min="0" max="72" .value=${this.delay} @input=${l=>{this.delay=l.target.value,this.errs={...this.errs,delay_hours:""}}} />${this.errs.delay_hours?n`<div class="msg" role="alert" slot="message" data-field-error="delay_hours">${this.errs.delay_hours}</div>`:d}</sw-field>
        ${this.howBlock(s.how_to_pay,e)}
      </div></fieldset>
      ${this.error?z("err",this.error):d}${this.ok?z("ok",a("ההגדרות נשמרו")):d}${this.unconfirmed?z("info",a("שום שינוי בעמוד הזה לא נשמר, וגם פרטי התשלום נשארו כמו שהיו.")):d}
      ${e?n`<div class="row" style="margin-block-start:14px"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save()}>${a("שמירה")}</sw-button></div>`:d}</div>
      <div class="card"><div class="hd"><b class="h3">${a("תצוגה מקדימה")}</b></div><div style="overflow:hidden;max-block-size:320px;border-radius:var(--sw-r-sm)" data-preview><elec-bill-paper .snapshot=${uo(this.biz,o,!!s.logo,this.onPaper?this.how:null)} .logo=${i} hash=""></elec-bill-paper></div></div></div>
    </div>`}};T([c()],ct.prototype,"st",2);T([c()],ct.prototype,"s",2);T([c()],ct.prototype,"biz",2);T([c()],ct.prototype,"terms",2);T([c()],ct.prototype,"delay",2);T([c()],ct.prototype,"how",2);T([c()],ct.prototype,"errs",2);T([c()],ct.prototype,"busy",2);T([c()],ct.prototype,"error",2);T([c()],ct.prototype,"ok",2);T([c()],ct.prototype,"ask",2);T([c()],ct.prototype,"unconfirmed",2);T([c()],ct.prototype,"onPaper",2);ct=T([L("elec-settings-business")],ct);var fo=Object.defineProperty,vo=Object.getOwnPropertyDescriptor,ke=(t,e,s,i)=>{for(var r=i>1?void 0:i?vo(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&fo(e,s,r),r};let We=class extends wt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams}render(){const[t,e]=this.segments;return t?t==="new"?n`<elec-account-wizard .customerId=${te()?this.params.get("customer")??"":""}></elec-account-wizard>`:e==="edit"?n`<elec-account-wizard .accountId=${t}></elec-account-wizard>`:n`<elec-account-page .accountId=${t} .tab=${e==="history"||e==="bills"?e:"status"}></elec-account-page>`:n`<elec-accounts-list></elec-accounts-list>`}};ke([k({attribute:!1})],We.prototype,"segments",2);ke([k({attribute:!1})],We.prototype,"params",2);We=ke([L("elec-accounts-page")],We);let Ke=class extends wt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams}render(){const[t]=this.segments;return t?n`<elec-bill-page .billId=${t}></elec-bill-page>`:n`<elec-bills-list></elec-bills-list>`}};ke([k({attribute:!1})],Ke.prototype,"segments",2);ke([k({attribute:!1})],Ke.prototype,"params",2);Ke=ke([L("elec-bills-page")],Ke);const ri=t=>t?.unit_id?`u:${t.unit_id}`:t?.floor_id?`f:${t.floor_id}`:"";function ni(t,e){const s=t.slice(2);if(t.startsWith("u:")){const i=e.units.find(r=>r.id===s);return i?{floor_id:i.floor_id,unit_id:i.id}:{floor_id:null,unit_id:null}}return{floor_id:t.startsWith("f:")&&e.floors.some(i=>i.id===s)?s:null,unit_id:null}}const Zl=t=>({name:t.name,place:"",main:!1,ratio:"1",suggestPlace:ri(t.place),suggestMain:t.main}),$o=t=>!!t.suggestPlace,td=t=>$o(t)||t.suggestMain,ed=t=>({...t,place:t.suggestPlace||t.place,main:t.main||t.suggestMain,suggestPlace:"",suggestMain:!1});function ue(t){const e=/^\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+(?:[.,]\d+)?)\s*)?$/.exec(t);if(!e)return null;const s=Number(e[1].replace(",","."))/(e[2]?Number(e[2].replace(",",".")):1);return Number.isFinite(s)&&s>0&&s<=1e4?Math.round(s*1e4)/1e4:null}function Ts(t){return t.already_meter_id?"connected":t.blocked?"blocked":"new"}const bo=t=>t.confidence!=="high"||t.counter.value==null||!["ok","none"].includes(t.link.state),sd=(t,e)=>e==="doubt"?Ts(t)==="new"&&bo(t):Ts(t)===e,ad=(t,e)=>{const s=e.trim().toLocaleLowerCase();return!s||[t.name,t.already_name,t.model,t.area_name,t.counter.ref].some(i=>(i??"").toLocaleLowerCase().includes(s))};function id(t,e){const s=new Map,i=r=>`${r.medium}|${r.name.trim().toLocaleLowerCase()}`;for(const[r,o]of Object.entries(e))for(const l of o)s.set(i({medium:r,name:l}),(s.get(i({medium:r,name:l}))??0)+1);for(const r of t)s.set(i(r),(s.get(i(r))??0)+1);return new Map(t.map(r=>[r.ref,Ce(r.name,(s.get(i(r))??0)>1?[r.name]:[]).error]))}function rd(t,e,s,i,r){return{ref:t.counter.ref,medium:t.medium,name:e.name.trim(),...ni(e.place,s),ratio:t.ratio_included||t.medium==="water"?1:ue(e.ratio)??1,main:e.main,accept_no_reading:i,seen:r?.value!=null?r.raw:null}}const nd=t=>[...t].sort((e,s)=>Na(e)-Na(s)),Na=t=>t.ok?t.warnings.length?1:2:0,od=t=>new Set(t.items.filter(e=>e.status==="failed").map(e=>e.ref)),go=(t,e)=>Math.max(1,Math.ceil(t/Math.max(1,e))),ld=(t,e,s)=>{const i=Math.min(Math.max(1,e),go(t.length,s));return t.slice((i-1)*s,i*s)};function bs(t,e){return Array.from({length:Math.ceil(t.length/e)},(s,i)=>t.slice(i*e,(i+1)*e))}async function wo(t,e){const s={items:[],created:0,existing:0,failed:0};let i=!1;for(const[r,o]of t.entries())try{if(i)throw new Error("not sent");const l=await e(o);s.items.push(...l.items),s.created+=l.created,s.existing+=l.existing,s.failed+=l.failed}catch(l){if(!r)throw l;i=!0,s.items.push(...o.map(h=>({ref:h.ref,status:"failed",meter_id:null,problem:"not_saved"}))),s.failed+=o.length}return s}var yo=Object.defineProperty,_o=Object.getOwnPropertyDescriptor,At=(t,e,s,i)=>{for(var r=i>1?void 0:i?_o(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&yo(e,s,r),r};const Ta=4;let St=class extends vt{constructor(){super(...arguments),this.bubbleSkin=new Ut(this),this.meter=null,this.log=null,this.ratio="",this.date="",this.note="",this.preview=null,this.stop=null,this.error="",this.busy=!1,this.timer=0,this.seq=0}connectedCallback(){super.connectedCallback(),this.ratio=String(this.meter?.ratio??1),this.date=ha(new Date).slice(0,10),this.meter&&Si(this.meter.id).then(t=>this.opened(t),t=>this.error=tt(t))}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}opened(t){this.log=t,t.included&&(this.ratio="1"),this.schedule()}close(){window.clearTimeout(this.timer),this.dispatchEvent(new CustomEvent("close"))}get same(){return ue(this.ratio)===(this.meter?.ratio??1)&&!this.log?.changes.some(t=>!t.voided_at&&t.effective_date>this.date)}body(){const t=ue(this.ratio);return t===null||!this.date||this.same?null:{ratio:t,effective_date:this.date,...this.note.trim()?{note:this.note.trim()}:{}}}set(t,e){this[t]=e,this.schedule()}schedule(){this.preview=null,this.stop=null,this.error="",this.seq+=1,window.clearTimeout(this.timer),this.body()&&(this.timer=window.setTimeout(()=>void this.ask(),300))}async ask(){const t=this.body(),e=this.meter;if(!t||!e)return;const s=this.seq;try{const i=await Ys(e,t,!0);s===this.seq&&(this.preview=i.preview)}catch(i){s===this.seq&&this.refuse(i)}}refuse(t){this.preview=null,this.stop={text:tt(t),code:t instanceof Tt?t.code:"",first:t instanceof Tt?String(t.body.details?.first_date??""):""}}async save(){const t=this.body();if(!(!t||!this.meter||!this.preview||this.busy)){this.busy=!0;try{const e=await Ys(this.meter,t,!1);this.dispatchEvent(new CustomEvent("saved",{detail:e.drafts}))}catch(e){this.refuse(e)}finally{this.busy=!1}}}renderPreview(t){const e=t.months.length>Ta?t.months.length-(Ta-1):0,s=t.months.slice(0,e),i=l=>s.reduce((h,m)=>h+m[l],0),r=[...e?[{name:a("עד {month}",{month:Ne(`${s[e-1].month}-01`)}),before:i("before_kwh"),after:i("after_kwh")}]:[],...t.months.slice(e).map(l=>({name:Ne(`${l.month}-01`),before:l.before_kwh,after:l.after_kwh}))],o=(l,h,m,p)=>n`<span class=${l}>${h}</span><span class="v ${l}"><span class="num">${m}</span></span><span class="v after"><span class="num">${p}</span></span>`;return n`<div class="change wide" role="status" data-ratio-preview>
      <span class="h">${a("קוט״ש")}</span><span class="h v">${a("עכשיו")}</span><span class="h v">${a("אחרי התיקון")}</span>
      ${o("sum",n`${a("צריכה מ-")}<span class="num">${Ft(t.effective_date)}</span>`,H(t.before_kwh),H(t.after_kwh))}
      ${r.length>1?r.map(l=>o("month",l.name,H(l.before),H(l.after))):d}
      ${t.reading?o("",n`${a("הקריאה האחרונה, על המונה")} <span class="num">${pe(t.reading.face_kwh)}</span>`,H(t.reading.before_kwh),H(t.reading.after_kwh)):d}
      <span class="line" data-ratio-added>${a("שינוי בצריכה")}: <span class="num ltr">${an(t.added_kwh)}</span> ${a("קוט״ש")}</span>
      ${t.drafts?n`<span class="line" data-ratio-drafts>${t.drafts===1?a("טיוטת חשבון אחת תחושב מחדש."):a("{n} טיוטות חשבון יחושבו מחדש.",{n:t.drafts})}</span>`:d}
      ${t.max_kw>t.max_kw_before?n`<span class="line" data-ratio-limit>${a("ההספק המרבי הסביר למונה יעלה מ-{before} ל-{after} קילוואט.",{before:pe(t.max_kw_before),after:pe(t.max_kw)})}</span>`:d}
      ${t.estimated?n`<span class="line" data-ratio-estimated>${a("הצריכה ברבע השעה שבה הוחלף המונה מחולקת בין שני המונים לפי הערכה, כי הקריאות שלו כבר לא נשמרות.")}</span>`:d}
    </div>
    ${t.calibration?n`<div class="alert warn wide" role="note" data-ratio-calibration><div>${a("למונה יש כיול עם מקדם {factor} מ-{date}. אם הוא הוגדר בגלל יחס השנאי השגוי, ההפרש ייספר פעמיים.",{factor:t.calibration.factor,date:Ft(t.calibration.effective_date)})}</div></div>`:d}`}renderStop(){const t=this.stop;return t?n`<div class="alert warn wide" role="alert" data-ratio-stop=${t.code}><div>${t.text}</div>
      ${t.first&&t.first>this.date?n`<sw-button size="sm" data-ratio-first @click=${()=>this.set("date",t.first)}>${a("לתקן מ-{date}",{date:Ft(t.first)})}</sw-button>`:d}</div>`:d}renderChanges(){const t=this.log?.changes.slice(0,3)??[];return t.length?n`<div class="before wide" data-ratio-changes>${t.map(e=>n`<div data-ratio-change=${e.id}>${a("מ-")}<span class="num">${Ft(e.effective_date)}</span>: ${a("יחס שנאי {ratio} במקום {before}",{ratio:e.ratio,before:e.ratio_before})}${e.created_by_name?n` · ${e.created_by_name}`:d}${e.voided_at?n` · ${a("הוחלף בתיקון אחר")}`:d}</div>`)}</div>`:d}render(){const t=ue(this.ratio),e=this.ratio.trim()!==""&&t===null,s=this.log?.included&&(this.meter?.ratio??1)===1;return n`<sw-dialog open heading=${a("יחס שנאי")} data-ratio-dialog @close=${i=>{i.stopPropagation(),this.close()}}>
      ${s?n`<div data-ratio-included>${a("הקריאות של המונה הזה כבר כוללות את יחס השנאי, ולכן אין מה לתקן.")}</div>`:n`<div class="form">
        <sw-field class="fld" label=${a("יחס שנאי")} hint=${e?a("מספר, או כמו שכתוב על השנאי: 200/5"):this.ratio.includes("/")&&t!==null?a("כלומר {ratio}",{ratio:t}):a("כמו שכתוב על השנאי, למשל 200/5")}><input
          id="ra" data-ratio-value inputmode="decimal" dir="ltr" autocomplete="off" class=${e?"err":""} aria-invalid=${e?"true":"false"} .value=${this.ratio} @input=${i=>this.set("ratio",i.target.value)} /></sw-field>
        <sw-field class="fld" label=${a("נכון מתאריך")} hint=${a("הצריכה תחושב מחדש מהתאריך הזה.")}><input
          id="rd" type="date" lang=${It()} data-ratio-date max=${ha(new Date).slice(0,10)} .value=${this.date} @input=${i=>this.set("date",i.target.value)} /></sw-field>
        <sw-field class="fld wide" label=${a("הערה (לא חובה)")}><input id="rn" data-ratio-note maxlength="500" .value=${this.note} @input=${i=>this.note=i.target.value} /></sw-field>
        ${this.preview?this.renderPreview(this.preview):d}
        ${this.renderStop()}
        ${this.log?.stays&&this.stop?.code!=="ratio_day_gone"?n`<div class="mut wide" data-ratio-stays>${a("המונה הוחלף ב-{date}. הצריכה של היום הזה תישאר ביחס הקודם, כי הנתונים שלו לפי שעה כבר לא נשמרים.",{date:Ft(this.log.stays)})}</div>`:d}
        ${this.error?n`<div class="alert err wide" role="alert" data-ratio-error>${this.error}</div>`:d}
        <div class="mut wide">${a("חשבונות שכבר הופקו לא משתנים.")}</div>
        ${this.renderChanges()}
      </div>
      <sw-button slot="footer" variant="primary" data-ratio-save ?disabled=${this.busy||!this.preview} @click=${()=>void this.save()}>${a("שמירת התיקון")}</sw-button>`}
      <sw-button slot="footer" @click=${()=>this.close()}>${s?a("סגירה"):a("ביטול")}</sw-button>
    </sw-dialog>`}};St.styles=[yt,Oi,W`
      :host {
        display: contents;
      }
      .change {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto auto;
        gap: calc(var(--sw-gap) / 2) var(--sw-gap);
        padding: var(--sw-gap);
        border-radius: var(--sw-r-md);
        background: var(--sw-surface-2);
        font-size: var(--sw-fs-sm);
      }
      .change .h {
        color: var(--sw-text-3);
      }
      .change .v {
        text-align: end;
        white-space: nowrap;
      }
      .change .after,
      .change .sum {
        color: var(--sw-heading);
        font-weight: var(--sw-fw-semibold);
      }
      .change .month {
        color: var(--sw-text-2);
        padding-inline-start: var(--sw-gap);
      }
      .change .line {
        grid-column: 1 / -1;
        color: var(--sw-text-2);
      }
      .before {
        display: flex;
        flex-direction: column;
        font-size: var(--sw-fs-sm);
        color: var(--sw-text-3);
      }
    `];At([k({attribute:!1})],St.prototype,"meter",2);At([c()],St.prototype,"log",2);At([c()],St.prototype,"ratio",2);At([c()],St.prototype,"date",2);At([c()],St.prototype,"note",2);At([c()],St.prototype,"preview",2);At([c()],St.prototype,"stop",2);At([c()],St.prototype,"error",2);At([c()],St.prototype,"busy",2);St=At([L("elec-ratio-dialog")],St);const gs=200,ko={found:()=>Gs("energy/connect"),places:()=>Gs("energy/connect/places"),check:async t=>{const e=[];for(const s of bs(t,gs))e.push(...(await ls("energy/connect/check",{items:s})).items);return e},save:t=>wo(bs(t,gs),e=>ls("energy/connect",{items:e})),addClocks:async t=>{let e=0;for(const s of bs(t,gs))e+=(await ls("energy/connect/clocks",{meter_ids:s})).completed;return e}},xo=Pi(()=>he(()=>import("./connect-mock-Ml7QsTuf.js"),[],import.meta.url)),Eo=Mi(async()=>(await xo()).demoConnect,{}),Le=()=>Ua()?ko:Eo,dd=()=>Le().found(),Oo=()=>Le().places(),cd=t=>Le().check(t),hd=t=>Le().save(t),pd=t=>Le().addClocks(t),So={waiting:a("מחכה לקריאה הראשונה"),communication_error:a("אין תקשורת עם המונה"),serial_mismatch:a("המספר הסידורי שונה מזה שהוגדר"),model_mismatch:a("דגם המונה שונה מזה שהוגדר"),identity_error:a("לא הצלחנו לזהות את המונה"),format_detection_pending:a("המונה עדיין מזוהה, נסו שוב בקרוב"),read_error:a("חלק מהקריאות נכשלו"),unknown:a("מצב הקריאה לא ידוע")},oi=t=>t==="ok"||t==="none"?"":So[t],Po={no_reading:a("אין קריאה כרגע"),periodic:a("מתאפס בכל יום או חודש"),resets:a("מתאפס מדי פעם"),phase_only:a("נמצא רק מונה של פאזה אחת"),tariff_only:a("נמצא רק מונה של תעריף אחד"),several_counters:a("במכשיר יש כמה מונים"),no_device:a("לא ידוע לאיזה מכשיר הוא שייך"),no_device_class:a("סוג המונה לא מוגדר"),no_state_class:a("לא ברור אם המונה מצטבר")};function ud(t){return oi(t.link.state)||(t.counter.value==null?a("אין קריאה כרגע"):t.confidence==="high"?"":t.reasons.map(e=>Po[e]).find(Boolean)??a("כדאי לבדוק שזה המונה הנכון"))}const Mo={exists:a("המונה כבר מחובר"),duplicate_ref:a("המונה נבחר פעמיים"),source_missing:a("המונה לא נמצא יותר"),name_taken:a("יש כבר מונה בשם הזה"),place_missing:a("המיקום שנבחר לא נמצא יותר"),no_reading:a("אין קריאה כרגע"),reading_changed:a("הקריאה ירדה מאז הבדיקה. בדקו שוב"),sensor_missing:a("אחת המדידות של המונה לא נמצאה"),sensor_unsuitable:a("אחת המדידות של המונה לא מתאימה"),ratio_included:a("הקריאות כבר כוללות את יחס השנאי"),ratio_not_supported:a("למונה מים אין יחס שנאי"),water_off:a("מודול המים כבוי"),water_denied:a("אין לכם הרשאה לנהל מוני מים"),not_saved:a("השמירה נכשלה. נסו שוב"),returned_energy:a("זה מונה של אנרגיה שחוזרת לרשת")},Co={no_reading:a("יחובר בלי קריאה"),resets:a("מתאפס מדי פעם"),no_device_class:a("סוג המונה לא מוגדר"),power_mismatch:a("ההספק לא מתאים לזרם. בדקו את יחס השנאי")},li=t=>t?Mo[t]??a("המונה לא מתאים לחיבור"):"";function md(t){const e=t.problems[0]??t.warnings[0];if(!e)return"";const s=e==="no_reading"?oi(t.link.state):"";return s||(t.problems.length?li(e):Co[e]??"")}const Da={power:a("הספק"),current:a("זרם"),voltage:a("מתח"),power_factor:a("מקדם הספק"),frequency:a("תדר"),reactive_power:a("הספק ריאקטיבי"),apparent_power:a("הספק מדומה"),energy_export:a("אנרגיה חוזרת")};function fd(t){if(t.medium==="water")return{short:a("מונה מים"),full:""};const e=Object.keys(Da).filter(o=>t.sensors.some(l=>l.role===o)).map(o=>Da[o]);if(!e.length)return{short:a("צריכה בלבד"),full:""};const s=new Set(t.sensors.map(o=>o.slot).filter(o=>o&&/^[123]$/.test(o))).size,i=[s>1?a("{n} פאזות",{n:s}):"",t.tariffs.length>1?a("{n} תעריפים",{n:t.tariffs.length}):""].filter(Boolean),r=t.sensors.length;return{short:[r===1?a("צריכה ומדידה אחת"):a("צריכה ועוד {n} מדידות",{n:r}),...i].join(" · "),full:e.join(", ")}}function zo(t){const e=new Set(t.floors.map(s=>s.building_id)).size>1;return t.floors.map(s=>({label:e?`${s.building_name} · ${s.name}`:s.name,options:[{key:`f:${s.id}`,label:a("{floor}, משותף",{floor:s.name})},...t.units.filter(i=>i.floor_id===s.id).map(i=>({key:`u:${i.id}`,label:Va(i.kind,i.label)}))]}))}function vd(t,e){const s=t.startsWith("u:")?e.units.find(r=>r.id===t.slice(2)):void 0,i=e.floors.find(r=>r.id===(s?s.floor_id:t.slice(2)));return i?s?`${Va(s.kind,s.label)} · ${i.name}`:i.name:""}function $d(t){const e=Ts(t);return e==="connected"?a("מחובר"):e==="blocked"?li(t.blocked):""}var No=Object.defineProperty,To=Object.getOwnPropertyDescriptor,ss=(t,e,s,i)=>{for(var r=i>1?void 0:i?To(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&No(e,s,r),r};const ws="#/explore/sites";let ve=class extends vt{constructor(){super(...arguments),this.places=null,this.back="",this.tree=void 0,this.phone=new Ci(this)}get empty(){return!!this.places&&!this.places.floors.length}get mayAdd(){return!Ua()||zi(ws)&&(ds("site.content.configure")||ds("system.configure"))}willUpdate(t){!t.has("places")||!this.empty||!this.mayAdd||this.tree||Ni().then(e=>this.tree=e,()=>this.tree=null)}go(t){this.dispatchEvent(new CustomEvent("leave")),fn(t,this.back)}renderNoFloors(){const t=(s,i="",r="")=>n`<div class="alert info" role="status" data-place-gap><div>${a("עוד לא הוגדרו קומות.")} ${s}</div>${i?n`<sw-button size="sm" data-place-gap-go @click=${()=>this.go(i)}>${r}</sw-button>`:d}</div>`;if(!this.mayAdd)return t(a("כדי להוסיף אותן יש לפנות למנהל המערכת."));if(this.phone.restricted("structure"))return t(a("הוספת קומות זמינה במחשב."));if(this.tree===void 0)return d;const e=this.tree?.sites.flatMap(s=>s.buildings??[])[0];return this.tree&&!e?t(a("מתחילים מאתר, אחריו מבנה ואחריו קומה. לקומה לא צריך תוכנית."),ws,a("אתרים ומבנים")):t(a("אחרי שמוסיפים קומה, היא תופיע כאן. לקומה לא צריך תוכנית."),e?`#/explore/buildings/${e.id}/floors`:ws,a("הוספת קומות"))}render(){if(this.empty)return this.renderNoFloors();if(!this.places||this.places.units.length)return d;const t=Ti()?ds("tenants.view")?a('עוד לא הוגדרו יחידות. מוסיפים אותן ב"{module}", בלשונית "{tab}".',{module:Xs(),tab:Di("structure",Ii())}):a("יחידות מוצגות כאן רק למי שמורשה לראות את הדיירים."):a('אין כאן יחידות, כי המודול "{module}" כבוי.',{module:Xs()});return n`<div class="mut" data-place-gap>${t}</div>`}};ve.styles=[yt,W`
      :host {
        display: block;
      }
      .alert {
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-3);
      }
      .alert > div {
        flex: 1 1 calc(var(--sw-s-10) * 5);
      }
    `];ss([k({attribute:!1})],ve.prototype,"places",2);ss([k()],ve.prototype,"back",2);ss([c()],ve.prototype,"tree",2);ve=ss([L("elec-place-gap")],ve);const Do=[30,60,120,360,720,1560,11520],me=t=>t>=2880&&t%1440===0?a("{n} ימים",{n:t/1440}):t>60&&t%60===0?a("{n} שעות",{n:t/60}):a("{n} דקות",{n:t});function Io(t){return[...new Set([...Do,...t?[t]:[]])].sort((s,i)=>s-i).map(s=>({minutes:s,text:s===1560?a("{t}, למונה שמדווח פעם ביום",{t:me(s)}):s===11520?a("{t}, למונה שמדווח פעם בשבוע",{t:me(s)}):me(s)}))}var Ro=Object.defineProperty,Lo=Object.getOwnPropertyDescriptor,oe=(t,e,s,i)=>{for(var r=i>1?void 0:i?Lo(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Ro(e,s,r),r};let Ht=class extends vt{constructor(){super(...arguments),this.bubbleSkin=new Ut(this),this.meters=[],this.general=null,this.pick="",this.time="",this.chose=!1,this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback();const t=this.meters.length===1?this.meters[0]:void 0;this.pick=t?.id??"",this.time=t?.silent_after?String(t.silent_after):"",this.general===null&&qt().limits().then(e=>this.general=e.values.stale_after_minutes,()=>{})}get meter(){return this.meters.find(t=>t.id===this.pick)}choose(t){this.pick=t,this.chose||(this.time=this.meter?.silent_after?String(this.meter.silent_after):"")}async save(){const t=this.meter;if(!t||this.busy)return;this.busy=!0,this.error="";const e=this.time?Number(this.time):null;try{try{await Js(t,e)}catch(s){if(!(s instanceof Tt&&s.code==="revision_conflict"))throw s;await Js(await Os(t.id),e)}this.dispatchEvent(new CustomEvent("saved"))}catch(s){this.error=tt(s)}finally{this.busy=!1}}render(){const t=this.meters.length!==1,e=(this.meter?.silent_after??null)===(this.time?Number(this.time):null);return n`<sw-dialog open heading=${t?a("זמן אחר למונה"):a("מתי המונה נחשב לא מדווח")} data-silent-dialog @close=${()=>this.dispatchEvent(new CustomEvent("close"))}>
      ${t?n`<sw-field class="fld" label=${a("מונה")}><select data-silent-meter @change=${s=>this.choose(s.target.value)}>
            <option value="" ?selected=${!this.pick}>${a("בחירת מונה")}</option>${this.meters.map(s=>n`<option value=${s.id} ?selected=${s.id===this.pick}>${s.name}${Yt(s).name&&Yt(s).name!==s.name?` · ${Yt(s).name}`:""}</option>`)}</select></sw-field>`:d}
      <sw-field class="fld" label=${a("לא מדווח אחרי")}><select data-silent-time @change=${s=>{this.chose=!0,this.time=s.target.value}}>
        <option value="" ?selected=${!this.time}>${this.general?a("כמו כל המונים, {t}",{t:me(this.general)}):a("כמו כל המונים")}</option>
        ${Io(this.meter?.silent_after).map(s=>n`<option value=${s.minutes} ?selected=${String(s.minutes)===this.time}>${s.text}</option>`)}</select></sw-field>
      ${this.error?n`<div class="alert err" role="alert" data-silent-error>${this.error}</div>`:d}
      <sw-button slot="footer" variant="primary" data-silent-save ?disabled=${this.busy||!this.meter||e} @click=${()=>void this.save()}>${a("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.dispatchEvent(new CustomEvent("close"))}>${a("ביטול")}</sw-button>
    </sw-dialog>`}};Ht.styles=[yt,be];oe([k({attribute:!1})],Ht.prototype,"meters",2);oe([k({attribute:!1})],Ht.prototype,"general",2);oe([c()],Ht.prototype,"pick",2);oe([c()],Ht.prototype,"time",2);oe([c()],Ht.prototype,"busy",2);oe([c()],Ht.prototype,"error",2);Ht=oe([L("elec-silent-dialog")],Ht);var jo=Object.defineProperty,Ao=Object.getOwnPropertyDescriptor,J=(t,e,s,i)=>{for(var r=i>1?void 0:i?Ao(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&jo(e,s,r),r};const Ie={reporting:a("מדווח"),stale:a("לא מדווח"),paused:a("מושהה")},Ds={reporting:"c-ok",stale:"c-warn",paused:"c-mut"},Ia={hours:a("24 שעות"),days:a("30 ימים"),months:a("12 חודשים")},Bo={install:a("התקנה"),reset:a("איפוס"),replace:a("החלפת מונה"),source_change:a("שינוי מקור")};function Fo(t,e){if(!t.length)return n`<div class="mut">${a("אין נתונים לתקופה")}</div>`;const o=Math.max(...t.map(y=>y.value),1)*1.15,l=588/t.length,h=Math.min(l*.64,24),m=Math.ceil(t.length/12),p=t.reduce((y,_,x)=>_.value>t[y].value?x:y,0),v=Ja();return n`<svg class="chart" viewBox="0 0 ${640} ${170}" role="img" aria-label=${e} data-chart>
    ${I`<line x1=${26} x2=${614} y1=${148} y2=${148} class="grid" />`}
    ${t.map((y,_)=>{const x=Math.max(y.value>0?2:0,y.value/o*126),g=Qa(_,l,640,26,v)+(l-h)/2,D=_===t.length-1;return I`<rect class=${D?"bar hi":"bar"} x=${g} y=${148-x} width=${h} height=${x} rx="3"><title>${y.label}: ${H(y.value)}</title></rect>
        ${_%m===0||D?I`<text x=${g+h/2} y=${164} text-anchor="middle">${y.label}</text>`:d}
        ${D||_===p?I`<text x=${g+h/2} y=${143-x} text-anchor="middle" class="val">${Math.round(y.value)}</text>`:d}`})}
  </svg>`}let Y=class extends $n{constructor(){super("days"),this.live=new es(this),this.points=[],this.log=null,this.logError="",this.dlgDetail=null,this.newName="",this.otherNames=[],this.nameError="",this.finalReading="",this.startReading="0",this.newRatio="",this.note="",this.replaceError="",this.places=null,this.newPlace="",this.newMain=!1,this.placeError="",this.replacePv=null,this.replaceOk=!1}fetchDetail(){return Os(this.meterId)}beforeLoad(){this.log?.meter_id!==this.meterId&&(this.log=null)}afterLoad(){this.loadSeries(),this.loadLog()}async fetchSeries(t,e,s,i){let r=await Ri(this.meterId,e,s,i);return t==="months"&&(r=qo(r)),()=>{this.points=r}}titles(t){return{heading:bt(t).primary,subheading:bt(t).secondary}}texts(){return{loadError:a("לא ניתן לטעון את המונה"),retry:a("נסה שוב")}}async loadLog(){const t=this.meterId;try{const e=await Xr(t);if(t!==this.meterId)return;this.log=e,this.logError=""}catch(e){t===this.meterId&&(this.logError=tt(e))}}openReadingsDialog(t){this.dlgDetail=t.detail,this.dlg=t.detail.kind}async onReadingsSaved(t){t.detail.meter_id===this.meterId&&(this.log=t.detail),this.fire("changed"),await this.refresh(),this.loadSeries()}async onRatioSaved(t){this.closeDialog(t),this.fire("changed"),await this.refresh(),this.loadSeries(),this.loadLog()}label(t){const e=new Date(t.t);return this.range==="hours"?Za(t.t).slice(0,2):this.range==="months"?`${e.getMonth()+1}/${String(e.getFullYear()).slice(2)}`:String(e.getDate())}async toggleStatus(){const t=this.detail;if(!(!t||this.busy||!this.isOn(t))){this.busy=!0,this.actionError="";try{await(t.status==="paused"?Li(t):ji(t)),this.fire("changed"),this.isOn(t)&&await this.load()}catch(e){this.isOn(t)&&(this.actionError=tt(e))}finally{this.busy=!1}}}async confirmRemove(){const t=this.detail;if(!(!t||this.busy)){this.busy=!0,this.actionError="";try{await Ai(t),this.closeDialog(t),this.fire("changed"),this.isOn(t)&&this.fire("close")}catch(e){this.isOn(t)&&(this.actionError=tt(e))}finally{this.busy=!1}}}openRename(){const t=this.detail;t&&(this.newName=t.name,this.nameError="",this.otherNames=[],this.dlg="rename",this.updateComplete.then(()=>window.setTimeout(()=>{const e=this.renderRoot.querySelector("[data-rename-input]");e?.focus(),e?.select()},80)),Qe().then(e=>this.isOn(t)&&(this.otherNames=e.filter(s=>s.id!==t.id).map(s=>s.name))).catch(()=>{}))}async rename(){const t=this.detail;if(!t||this.busy)return;const e=Ce(this.newName,this.otherNames);if(e.name&&e.name.toLocaleLowerCase()===t.name.trim().toLocaleLowerCase()&&e.name===t.name)return void(this.dlg="");if(e.error)return void(this.nameError=e.error);this.busy=!0,this.nameError="";try{await Bi(t,e.name),this.closeDialog(t),this.fire("changed"),await this.refresh()}catch(s){if(!this.isOn(t))return;s instanceof Tt&&s.code==="revision_conflict"?(this.nameError=a("מישהו אחר שינה את המונה בינתיים. הנתונים רועננו, בדקו את השם ושמרו שוב."),await this.refresh()):this.nameError=tt(s)}finally{this.busy=!1}}openPlace(){const t=this.detail;t&&(this.newPlace=ri(t.place),this.newMain=!!t.main,this.placeError="",this.dlg="place",Oo().then(e=>this.places=e,e=>this.placeError=tt(e)))}async savePlace(){const t=this.detail;if(!(!t||!this.places||this.busy)){this.busy=!0,this.placeError="";try{await Fi(t,{...ni(this.newPlace,this.places),main:this.newMain}),this.closeDialog(t),this.fire("changed"),await this.refresh()}catch(e){if(!this.isOn(t))return;this.placeError=tt(e),e instanceof Tt&&e.code==="revision_conflict"&&await this.refresh()}finally{this.busy=!1}}}async setLimit(t){const e=this.detail;return e?bn(e,async()=>this.show(await Os(e.id)),s=>s.max_kw,s=>qi(s,t)):null}get ratio(){return this.detail?.ratio||1}faceHint(t,e=this.ratio){if(this.ratio===1)return"";const s=rn(t,e);return s==null?a("כמו שכתוב על המונה"):a("כמו שכתוב על המונה. אחרי יחס שנאי {ratio}: {kwh} קוט״ש",{ratio:e,kwh:pe(s)})}openReplace(){this.finalReading=this.detail?.reading_kwh!=null?String(Math.round(this.detail.reading_kwh/this.ratio*1e3)/1e3):"",this.startReading="",this.newRatio=String(this.ratio),this.note="",this.replaceError="",this.replacePv=null,this.replaceOk=!1,this.dlg="replace"}replaceInput(t,e){this[t]=e,t!=="note"&&(this.replacePv=null,this.replaceOk=!1)}startProposal(){const t=this.detail?.new_meter_kwh;return t==null||this.startReading.trim()?d:n`<div class="wide"><sw-button size="sm" data-replace-proposal @click=${()=>this.replaceInput("startReading",String(t))}>${a("המונה מראה עכשיו {v}, להשתמש במספר הזה",{v:pe(t)})}</sw-button></div>`}async replace(){const t=this.detail,e=Number(this.finalReading),s=Number(this.startReading);if(!t||this.busy)return;if(this.finalReading.trim()===""||!Number.isFinite(e)||e<0)return void(this.replaceError=a("צריך להזין קריאה סופית תקינה"));if(this.startReading.trim()===""||!Number.isFinite(s)||s<0)return void(this.replaceError=a("צריך להזין קריאת התחלה תקינה"));const i=ue(this.newRatio);if(i===null)return void(this.replaceError=a("יחס שנאי: מספר, או כמו שכתוב על השנאי: 200/5"));const r={final_reading_kwh:e,start_reading_kwh:s,...i===this.ratio?{}:{ratio:i}};if(this.replacePv?.needs_confirm&&!this.replaceOk)return void(this.replaceError=a("צריך לאשר שבדקתם את הקריאה הסופית"));this.busy=!0,this.replaceError="";try{if(!this.replacePv){const o=await Hi(t,r);this.isOn(t)&&(this.replacePv=o);return}this.show(await Ui(t,{...r,note:this.note.trim()||void 0,confirm:this.replacePv.needs_confirm&&this.replaceOk})),this.closeDialog(t),this.fire("changed")}catch(o){if(!this.isOn(t))return;const l=o instanceof Tt&&o.code==="replacement_needs_confirm"?o.body.details?.preview:void 0;l&&(this.replacePv=l,this.replaceOk=!1),this.replaceError=tt(o)}finally{this.busy=!1}}startJump(t){const e=s=>pe(s==null?null:s/(t?.ratio||1));return(t?.added_kwh??0)<0?a("המונה מראה עכשיו {shown}, פחות מקריאת ההתחלה {start}. בדקו שהקלדתם את המספר שכתוב על המונה.",{shown:e(t?.shown_kwh),start:e(t?.reading_kwh)}):a("המונה מראה עכשיו {shown}, וקריאת ההתחלה היא {start}. ההפרש יתווסף לצריכה: {kwh} קוט״ש.",{shown:e(t?.shown_kwh),start:e(t?.reading_kwh),kwh:H(t?.added_kwh)})}replacePreview(){const t=this.replacePv;if(!t)return d;const e=t.final,s=e?e.effect==="allocation"?a("הקריאה הסופית תוסיף {kwh} קוט״ש למונה הישן, מהדיווח האחרון ({from}) ועד ההחלפה.",{kwh:H(e.added_kwh),from:ms(e.from)}):e.reason==="below_counter"?a("הקריאה הסופית נמוכה מהקריאה האחרונה במערכת ({kwh} קוט״ש). היא תישמר להשוואה בלבד ולא תתווסף צריכה.",{kwh:H(e.last_reading_kwh)}):a("הקריאה הסופית תישמר להשוואה בלבד ולא תתווסף צריכה (אין קריאה אחרונה ברורה של המונה במערכת)."):a("בלי קריאה סופית לא תתווסף צריכה למונה הישן.");return n`<div class="alert ${t.needs_confirm?"warn":"info"} wide" role="status" data-replace-preview=${t.needs_confirm?"confirm":"ok"}>
      <div>
        <div data-replace-preview-main>${s}</div>
        ${t.start.old_meter_shown?n`<div data-replace-old-shown>${a("כרגע מתקבל עוד המספר של המונה הישן. הספירה תתחיל כשיגיע המספר של המונה החדש.")}</div>`:d}
        ${e?.typical_daily_kwh!=null?n`<div class="mut" data-replace-typical>${a("יום טיפוסי בחודש האחרון: {kwh} קוט״ש. הצפוי לפער הזה: {exp} קוט״ש.",{kwh:H(e.typical_daily_kwh),exp:H(e.expected_kwh)})}</div>`:d}
        ${t.warnings.map(i=>n`<div data-replace-warning=${i.code}><b>${i.code==="outlier"?a("הצריכה שתתווסף גבוהה בהרבה מהשימוש בימים האחרונים. בדקו את הקריאה."):i.code==="start_jump"?this.startJump(t.start):a("המערכת זיהתה איפוס במונה ב-{at} - ייתכן שזו ההחלפה עצמה. קריאה סופית תוסיף את הצריכה פעם שנייה; אפשר להחליף בלי קריאה סופית.",{at:ms(i.at)})}</b></div>`)}
        ${t.needs_confirm?n`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${a("בדקתי את הקריאה, להחליף בכל זאת")} @change=${i=>{this.replaceOk=Qs(i),this.replaceError=""}}></sw-checkbox>`:d}
        ${e?.effect==="allocation"?n`<div class="mut" data-replace-undo>${a("אפשר לבטל את הקריאה הסופית תוך {h} שעות ברשימת הקריאות הידניות, כל עוד לא הופק חיוב.",{h:t.undo_window_hours})}</div>`:d}
      </div>
    </div>`}renderBody(t){return n`<div class="body" data-meter-card=${t.id}>
      ${this.renderStatus(t)}
      ${this.renderFacts(t)}
      ${this.renderUse()}
      ${this.renderEpochs(t)}
      ${this.renderReadings()}
      ${this.renderManage(t)}
    </div>`}renderStatus(t){return n`<div class="row"><span class="chip ${Ds[t.status]}" data-meter-status=${t.status}>${Ie[t.status]}</span>${t.main?n`<span class="chip c-acc nodot" data-meter-main>${a("מונה ראשי")}</span>`:d}${lt()?.mark(t.id)}<span class="sp"></span>${lt()?.allValues(t.id)}</div>`}renderFacts(t){return n`<dl class="kv">
        <dt>${t.place?a("מיקום"):a("אזור")}</dt><dd data-meter-spot>${Yt(t).name??"-"}${t.floor_name?` · ${t.floor_name}`:""}</dd>
        ${t.place&&t.area_name?n`<dt>${a("אזור")}</dt><dd data-meter-area>${t.area_name}</dd>`:d}
        <dt>${a("קריאה נוכחית")}</dt><dd><span class="num">${H(t.reading_kwh)}</span> <span class="mut">${a("קוט״ש")}</span></dd>
        <dt>${a("דיווח אחרון")}</dt><dd><span class="num">${ms(t.last_report_at)}</span></dd>
        ${t.silent_after?n`<dt>${a("לא מדווח אחרי")}</dt><dd data-meter-silent-after>${me(t.silent_after)}</dd>`:d}
        <dt>${a("יחידה")}</dt><dd>${a("קוט״ש")} · ${a("מונה מצטבר")}</dd>
        ${t.max_kw?n`<dt>${a("מגבלת הספק")}</dt><dd data-meter-limit-now><span class="num">${t.max_kw.toLocaleString("en-US")}</span> ${a("קילוואט")}</dd>`:d}
        ${t.ratio!=null&&t.ratio!==1?n`<dt>${a("יחס שנאי")}</dt><dd><span class="num" data-meter-ratio>${t.ratio}</span></dd>`:d}
        <dt>${a("בחשבונות")}</dt><dd>${t.accounts.length?t.accounts.join(", "):n`<span class="mut">-</span>`}</dd>
      </dl>`}renderUse(){const t=this.points.map(e=>({label:this.label(e),value:e.kwh}));return n`<div class="row"><h3>${a("צריכה")}</h3><span class="sp"></span>
        ${this.rangeSeg(a("טווח"),e=>Ia[e])}</div>
      ${this.chartError?n`<div class="alert err" role="alert">${a("לא ניתן לטעון את גרף הצריכה")}</div>`:Fo(t,a("גרף צריכה, {range}",{range:Ia[this.range]}))}`}renderEpochs(t){return n`<h3>${a("תקופות מונה")}</h3>
      <div class="list" data-epochs>${t.epochs.map(e=>n`<div class="li"><div class="grow"><div class="t1">${Bo[e.reason]??e.reason} · <span class="num">${Ft(e.started_at)}</span></div>
        <div class="t2 wrap">${a("קריאת התחלה")} <span class="num">${H(e.start_reading_kwh)}</span>${e.ended_at?n` · ${a("עד")} <span class="num">${Ft(e.ended_at)}</span>`:""}${e.note?` · ${e.note}`:""}</div></div>${e.ended_at?d:n`<span class="chip acc nodot">${a("פעיל")}</span>`}</div>`)}</div>`}renderReadings(){return n`<elec-meter-readings .log=${this.log} error=${this.logError} ?canManage=${this.canManage} @open-dialog=${t=>this.openReadingsDialog(t)}></elec-meter-readings>`}renderManage(t){return n`${this.actionError?n`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>`:d}
      ${this.canManage?this.actionsRow({rename:a("שינוי שם"),place:a("מיקום"),silent:a("זמן דיווח"),limit:a("מגבלת הספק"),ratio:a("יחס שנאי"),replace:a("החלפת מונה"),pause:t.status==="paused"?a("חידוש"):a("השהיה"),remove:a("הסרה"),pauseDisabled:this.busy,onRename:()=>this.openRename(),onPlace:()=>this.openPlace(),onSilent:()=>this.dlg="silent",onLimit:()=>this.dlg="limit",onRatio:()=>this.dlg="ratio",onReplace:()=>this.openReplace(),onPause:()=>void this.toggleStatus(),onRemove:()=>{this.actionError="",this.dlg="remove"}}):d}`}renderDialogs(){const t=this.detail,e=!!this.replaceError&&!this.finalReading;return n`
      <sw-dialog ?open=${this.dlg==="remove"} heading=${a("הסרת המונה")} subheading=${t?this.titles(t).heading:""} data-meter-remove-dialog @close=${()=>this.dlg=""}>
        <div>${a("המונה יוסר מהרשימה. הנתונים שנאספו יישמרו.")}</div>
        ${this.actionError&&this.dlg==="remove"?n`<div class="alert err" role="alert">${this.actionError}</div>`:d}
        <sw-button slot="footer" variant="danger" data-meter-remove-confirm ?disabled=${this.busy} @click=${()=>void this.confirmRemove()}>${a("הסרה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="rename"} heading=${a("שינוי שם המונה")} data-meter-rename-dialog @close=${()=>this.dlg=""}>
        ${(()=>{const s=Ce(this.newName,this.otherNames);return s.name===this.detail?.name&&(s.duplicate=!1),n`<div class="fld">
            <label for="rn">${a("שם המונה")}</label>
            <div class="inp ${this.nameError?"err":""}"><input id="rn" data-rename-input autocomplete="off" aria-invalid=${this.nameError?"true":"false"} aria-describedby="rn-msg" .value=${this.newName}
              @input=${r=>{this.newName=r.target.value,this.nameError=""}}
              @keydown=${r=>{r.key==="Enter"&&(r.preventDefault(),this.rename())}} /></div>
            <div id="rn-msg">
              ${this.nameError?n`<div class="msg" role="alert" data-rename-error>${this.nameError}</div>`:d}
              ${!this.nameError&&s.duplicate?n`<div class="msg" role="alert" data-rename-dup>${ai}</div>`:d}
              <div class="mut" data-rename-hint>${Rn}</div>
            </div>
          </div>`})()}
        <sw-button slot="footer" variant="primary" data-rename-save ?disabled=${this.busy||Ce(this.newName,this.otherNames).duplicate&&this.newName.trim()!==this.detail?.name} @click=${()=>void this.rename()}>${a("שמירה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="place"} heading=${a("מיקום המונה")} data-meter-place-dialog @close=${()=>this.dlg=""}>
        <sw-field class="fld" label=${a("יחידה או קומה")}>
          <select id="pl" data-place-select ?disabled=${!this.places?.floors.length} @change=${s=>this.newPlace=s.target.value}>
            <option value="" ?selected=${!this.newPlace}>${this.places?a("בלי מיקום"):a("טוען…")}</option>
            ${this.places?zo(this.places).map(s=>n`<optgroup label=${s.label}>${s.options.map(i=>n`<option value=${i.key} ?selected=${i.key===this.newPlace}>${i.label}</option>`)}</optgroup>`):d}</select></sw-field>
        <elec-place-gap .places=${this.places} back=${a("חזרה למונה")}></elec-place-gap>
        ${this.places?.units.length?n`<div class="mut">${a("מונה בלי יחידה הוא משותף, למשל מעלית או תאורת מדרגות.")}</div>`:d}
        <sw-checkbox data-place-main label=${a("מונה ראשי: מודד גם את המונים שאחריו ולא נספר בסך הכול")} ?checked=${this.newMain} @change=${s=>this.newMain=Qs(s)}></sw-checkbox>
        ${this.placeError?n`<div class="alert err" role="alert" data-place-error>${this.placeError}</div>`:d}
        <sw-button slot="footer" variant="primary" data-place-save ?disabled=${this.busy||!this.places} @click=${()=>void this.savePlace()}>${a("שמירה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      ${this.dlg==="silent"&&t?n`<elec-silent-dialog .meters=${[t]} @close=${()=>this.dlg=""} @saved=${()=>this.saved(t)}></elec-silent-dialog>`:d}
      ${this.dlg==="limit"&&t?n`<elec-limit-dialog .value=${t.max_kw??0} .ratio=${this.ratio} .save=${s=>this.setLimit(s)} @close=${()=>this.dlg=""} @saved=${()=>this.saved(t)}></elec-limit-dialog>`:d}
      <sw-dialog ?open=${this.dlg==="replace"} heading=${a("החלפת מונה")} data-meter-replace-dialog @close=${()=>this.dlg=""}>
        <div class="form">
          <sw-field class="fld" label=${a("קריאה סופית של המונה הישן")} unit=${a("קוט״ש")} hint=${this.faceHint(this.finalReading)}><input id="fr" class=${e?"err":""} aria-invalid=${e?"true":"false"} data-replace-final inputmode="decimal" .value=${this.finalReading} @input=${s=>this.replaceInput("finalReading",s.target.value)} /></sw-field>
          <sw-field class="fld" label=${a("קריאת התחלה של המונה החדש")} unit=${a("קוט״ש")} hint=${this.faceHint(this.startReading,ue(this.newRatio)??this.ratio)||a("כמו שכתוב על המונה")}><input id="sr" data-replace-start inputmode="decimal" .value=${this.startReading} @input=${s=>this.replaceInput("startReading",s.target.value)} /></sw-field>
          ${this.startProposal()}
          ${this.ratio===1?d:n`<sw-field class="fld wide" label=${a("יחס שנאי של המונה החדש")} hint=${a("כמו שכתוב על השנאי, למשל 200/5")}><input id="nr" data-replace-ratio inputmode="decimal" dir="ltr" autocomplete="off" .value=${this.newRatio} @input=${s=>this.replaceInput("newRatio",s.target.value)} /></sw-field>`}
          <sw-field class="fld wide" label=${a("הערה (לא חובה)")}><input id="nt" data-replace-note .value=${this.note} @input=${s=>this.replaceInput("note",s.target.value)} /></sw-field>
          ${this.replacePreview()}
          ${this.replaceError?n`<div class="alert err wide" role="alert" data-replace-error>${this.replaceError}</div>`:d}
        </div>
        <sw-button slot="footer" variant="primary" data-replace-save ?disabled=${this.busy||!!this.replacePv?.needs_confirm&&!this.replaceOk} @click=${()=>void this.replace()}>${this.replacePv?a("אישור והחלפה"):a("בדיקה לפני החלפה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      ${this.dlg==="ratio"&&t?n`<elec-ratio-dialog .meter=${t} @close=${()=>this.dlg=""} @saved=${()=>void this.onRatioSaved(t)}></elec-ratio-dialog>`:d}
      ${t&&(this.dlg==="reading"||this.dlg==="calibrate"||this.dlg==="undo-reading"||this.dlg==="undo-calibration")?n`<elec-reading-dialogs .meterId=${this.meterId} .ratio=${this.ratio} .log=${this.log} .kind=${this.dlg} .targetId=${this.dlgDetail?.id??""} .presetFactor=${this.dlgDetail?.factor??""}
            .presetAnchor=${this.dlgDetail?.anchor??""} @close=${()=>this.closeDialog(t)} @saved=${s=>void this.onReadingsSaved(s)}></elec-reading-dialogs>`:d}`}};Y.styles=[yt,vn,W`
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
    `];J([c()],Y.prototype,"points",2);J([c()],Y.prototype,"log",2);J([c()],Y.prototype,"logError",2);J([c()],Y.prototype,"dlgDetail",2);J([c()],Y.prototype,"newName",2);J([c()],Y.prototype,"otherNames",2);J([c()],Y.prototype,"nameError",2);J([c()],Y.prototype,"finalReading",2);J([c()],Y.prototype,"startReading",2);J([c()],Y.prototype,"newRatio",2);J([c()],Y.prototype,"note",2);J([c()],Y.prototype,"replaceError",2);J([c()],Y.prototype,"places",2);J([c()],Y.prototype,"newPlace",2);J([c()],Y.prototype,"newMain",2);J([c()],Y.prototype,"placeError",2);J([c()],Y.prototype,"replacePv",2);J([c()],Y.prototype,"replaceOk",2);Y=J([L("elec-meter-card")],Y);function qo(t){const e=new Map;for(const s of t){const i=new Date(s.t),r=`${i.getFullYear()}-${String(i.getMonth()+1).padStart(2,"0")}-01T00:00:00Z`;e.set(r,(e.get(r)??0)+s.kwh)}return[...e.entries()].map(([s,i])=>({t:s,kwh:Math.round(i*100)/100}))}class Ho{constructor(e,s){this.host=e,this.ask=s,this.page=null,this.whole=!1,this.failed=!1,this.key="",this.turn=0,e.addController(this)}hostUpdated(){const e=this.ask(),s=e?JSON.stringify(e):"";s!==this.key&&(this.key=s,this.page=null,this.failed=!1,this.host.requestUpdate(),this.again())}async again(){const e=this.ask(),s=this.turn+=1;if(!e)return;const i=await on(e).catch(()=>null);s===this.turn&&(this.page=i??this.page,this.whole=i?!!i.whole_building:this.whole,this.failed=!this.page,this.host.requestUpdate())}}var Uo=Object.defineProperty,Vo=Object.getOwnPropertyDescriptor,xe=(t,e,s,i)=>{for(var r=i>1?void 0:i?Vo(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Uo(e,s,r),r};const Wo={search:f("חיפוש מונה"),view:f("תצוגה"),cards:f("כרטיסים"),table:f("טבלה"),area:f("אזור"),areas:f("אזורים"),allAreas:f("כל האזורים"),fold:f("כיווץ"),unfold:f("הרחבה"),addMeter:f("הוספת מונה"),loadError:f("לא ניתן לטעון את המונים"),retry:f("נסה שוב")};let Qt=class extends wr{constructor(){super({viewKey:"sw.elec.meters.view",collapseKey:"sw.elec.meters.collapsed",route:"/infra/electricity/meters",access:j,onAccess:Ze}),this.live=new es(this),this.picked=[],this.pickedNames={},this.nameTouched=!1,this.adding=!1,this.addErrors=[],this.totals=new Ho(this,()=>this.phase==="ready"&&this.meters.length?{building:this.building||null,area:this.areaFilter||null,as_set:this.areaFilter?"true":null}:null)}texts(){return Wo}fetchMeters(){return Qe()}async afterLoad(t){t||await this.totals.again()}readBuildingFilter(){return Vi()}inBuilding(t,e){return Wi(t.buildings,e)}alsoTag(t){const e=Ki(t.buildings,this.building,this.buildingMeta);return e?n`<span class="mut" data-also> · ${e}</span>`:d}areaTree(){return Yi(this.scoped())}inArea(t,e){const s=e.startsWith("floor:")?e.slice(6):"";return s?(t.floor_id??t.floor_name??"_none")===s:Yt(t).id===e}matchesSearch(t,e){return si(t).includes(e)||Gi(t).includes(e)}flash(t){this.toaster.show(t,{ms:6e3})}openAdd(){this.setParams({connect:"1",add:null,meter:null})}openManual(){this.picked=[],this.pickedNames={},this.nameTouched=!1,this.addErrors=[],this.setParams({add:"1",connect:null,meter:null})}closeAdd(){this.setParams({add:null})}onPick(t){this.picked=t.detail.selected;const e={};for(const s of this.picked)e[s]=this.pickedNames[s]??t.detail.names?.[s]??"";this.pickedNames=e}nameChecks(){return this.picked.map(t=>{const e=[...this.meters.map(s=>s.name),...this.picked.filter(s=>s!==t).map(s=>this.pickedNames[s]??"")];return{id:t,...Ce(this.pickedNames[t]??"",e)}})}async confirmAdd(){if(!this.picked.length||this.adding)return;this.nameTouched=!0;const t=this.nameChecks();if(t.some(s=>s.error))return;this.adding=!0,this.addErrors=[];const e=await Xi(t.map(s=>({entity_id:s.id,name:s.name})));this.adding=!1,e.added.length&&(await this.load(!1),this.flash(e.added.length===1?f("המונה נוסף"):f("{n} מונים נוספו",{n:e.added.length}))),e.failed.length?(this.addErrors=e.failed.map(s=>s.message),this.picked=e.failed.map(s=>s.entity_id)):(this.picked=[],this.closeAdd())}mainTag(t){return t.main?n`<span class="mut" data-main> · ${f("מונה ראשי")}</span>`:d}statusChip(t){return n`<span class="chip ${Ds[t.status]}" data-status=${t.status}>${Ie[t.status]}</span>`}statusCellChip(t){return n`<span class="chip" data-tone=${yr(Ds[t.status])} data-status=${t.status}>${Ie[t.status]}</span>`}staleNote(t){return t.status==="stale"&&t.last_report_at?n` <span class="mut">${f("מ-")}<span class="num">${Za(t.last_report_at)}</span></span>`:d}openMeter(t){this.setParams({meter:t.id})}renderTiles(){const t=!!this.areaFilter&&this.totals.whole,e=t?"":this.areaFilter,s=(p,v=!1)=>t?n`<div class="k below" data-whole style=${v?"padding-inline-end:1.75rem":d}><span>${p}</span><span><i> · </i>${f("כל האזורים")}</span></div>`:n`<div class="k">${p}</div>`,i=e?this.scoped().filter(p=>this.inArea(p,e)):this.scoped(),r=Ji(i),o=this.totals.page,l=o?.reason==="several_mains",h=p=>(v=>v?.virtual?"–":nn(v?.value))(o&&p?fs(o,p):null),m=(p,v)=>{const y=o&&p?fs(o,p):null,_=x=>x.map((g,D)=>n`<span>${D?n`<i> · </i>`:d}${g}</span>`);return y?.below?n`<div class="mut below" data-below>${_([y.below,...y.lack])}</div>${y.virtual?n`<div class="below virtual" data-virtual>${_([y.virtual.name,y.virtual.text])}</div>`:d}`:!r.total||p&&p.total!==null?d:n`<div class="mut">${p?v:this.totals.failed?f("הסכום לא נטען"):f("טוען…")}</div>`};return n`<div class="tiles" data-tiles>
      <div class="tile">${s(f("היום"))}<div class="v"><span class="num" data-today>${h(o?.today)}</span><span class="u">${f("קוט״ש")}</span></div>${m(o?.today,f("אין נתון להיום"))}</div>
      <div class="tile">${s(f("מתחילת החודש"))}<div class="v"><span class="num" data-month>${h(o?.month)}</span><span class="u">${f("קוט״ש")}</span></div>${m(o?.month,f("אין נתון לחודש הזה"))}</div>
      <div class="tile">${s(f("מדווחים"))}<div class="v"><span class="num" data-count="reporting">${r.reporting}</span><span class="u">${f("מתוך {n}",{n:r.total})}</span></div></div>
      <div class="tile" ?data-warn=${r.stale>0} style=${lt()?"position:relative":d}>${s(f("לא מדווחים"),r.stale>0)}<div class="v" style=${r.stale?"color:var(--sw-warning-text)":""}><span class="num" data-count="stale">${r.stale}</span></div>${r.stale?lt()?.silentTile():d}</div>
    </div>${l?n`<div class="row mut" style="flex-wrap:nowrap" role="status" data-several-mains><sw-icon name="route" size="16" style="flex:none"></sw-icon><span>${o.unplaced_dash&&[o.today,o.month].some(p=>fs(o,p).value===null)?f("יש כמה מונים ראשיים. עד שיסודר מי מזין את מי, אין מספר מדוד."):f("יש כמה מונים ראשיים. עד שיסודר מי מזין את מי, הסכום הוא של היחידות.")}${this.access.manage?n` <a class="lnk" style="display:inline" href=${R.settings("meter-tree")}>${f("סידור המונים")}</a>`:d}</span></div>`:d}`}entityLine(t,e){const s=bt(t).secondary;return s?n`<div class="${e} ent" data-meter-entity title=${f("שם הישות")}>${s}</div>`:d}tableColumns(t){const e=[{key:"name",label:f("שם"),kind:"truncate",cellTitle:s=>[bt(s).primary,bt(s).secondary].filter(Boolean).join(" - "),render:s=>n`<span class="t1">${bt(s).primary}${this.mainTag(s)}</span>${this.entityLine(s,"t2")}`},{key:"area",label:f("אזור"),render:s=>n`${Yt(s).name??"-"}${this.narrow?d:n`<span class="mut"> · ${s.floor_name??""}</span>`}${this.alsoTag(s)}`},{key:"reading",label:f("קריאה נוכחית (קוט״ש)"),kind:"num",render:s=>H(s.reading_kwh)},{key:"today",label:f("היום"),kind:"num",render:s=>H(s.today_kwh)},{key:"month",label:f("מתחילת החודש"),kind:"num",render:s=>H(s.month_kwh)},{key:"status",label:f("מצב"),kind:"status",render:s=>n`${this.statusCellChip(s)}${this.staleNote(s)}${lt()?.mark(s.id)}`}];return t&&!this.narrow&&e.push({key:"accounts",label:f("בחשבונות"),render:s=>s.accounts_count?String(s.accounts_count):n`<span class="mut">-</span>`}),e}renderTable(t){const e=t.some(s=>s.accounts_count!=null);return n`<sw-table class="t card flush scrollx desk-only" data-meters-table .columns=${this.tableColumns(e)} .rows=${t}
      .rowAttrs=${s=>({"data-meter":String(s.id)})} @row-select=${s=>this.openMeter(s.detail.row)}></sw-table>`}renderCards(t){return n`<div class="cards desk-only" data-meters-cards>${t.map(e=>n`<div class="card mcard" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${s=>this.onKey(s,e)}>
      <div class="row"><b>${bt(e).primary}${this.mainTag(e)}</b><span class="sp"></span>${this.statusChip(e)}${lt()?.mark(e.id)}</div>
      ${this.entityLine(e,"mut")}
      <div class="mut">${Yt(e).name??""}${e.floor_name?` · ${e.floor_name}`:""}${this.alsoTag(e)}</div>
      <div class="row" style="align-items:baseline"><span class="big num">${H(e.today_kwh)}</span><span class="mut">${f("קוט״ש היום")}</span><span class="sp"></span><span class="mut num">${H(e.reading_kwh)}</span></div></div>`)}</div>`}renderRows(t){return n`<div class="list phone-only" style="flex-direction:column" data-meters-rows>${t.map(e=>n`<div class="li pick" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${s=>this.onKey(s,e)}>
      <div class="grow"><div class="t1">${bt(e).primary}${this.mainTag(e)}</div>${this.entityLine(e,"t2")}<div class="t2">${Yt(e).name??""}${this.alsoTag(e)} · ${f("היום")} <span class="num">${H(e.today_kwh)}</span> ${f("קוט״ש")}</div></div>
      <div style="text-align:end">${this.statusChip(e)}<div class="t2 num" style="margin-block-start:4px">${H(e.reading_kwh)}</div>${lt()?.mark(e.id)}</div></div>`)}</div>`}renderNames(){return n`<div class="names" data-add-names>
      ${this.nameChecks().map((t,e)=>{const s=t.error&&(this.nameTouched||t.duplicate);return n`<div class="fld">
          <label for="mn${e}">${this.picked.length>1?f("שם המונה {n}",{n:e+1}):f("שם המונה")}</label>
          <div class="inp ${s?"err":""}"><input id="mn${e}" data-add-name=${t.id} autocomplete="off" aria-invalid=${s?"true":"false"} .value=${this.pickedNames[t.id]??""}
            @input=${i=>this.pickedNames={...this.pickedNames,[t.id]:i.target.value}} /></div>
          ${s?n`<div class="msg" role="alert" data-add-name-error>${t.error}</div>`:d}
        </div>`})}
    </div>`}renderConnect(){return this.params.get("connect")!=="1"||!this.access.manage?d:(he(()=>import("./connect-wizard-BiaLh78g.js"),__vite__mapDeps([0]),import.meta.url),n`<elec-connect-wizard .taken=${this.meters.map(t=>t.name)} @connected=${()=>void this.load(!1)} @manual=${()=>this.openManual()} @close=${()=>this.setParams({connect:null})}></elec-connect-wizard>`)}renderAdd(){const t=this.params.get("add")==="1"&&this.access.manage;return n`${this.renderConnect()}<sw-dialog ?open=${t} wide heading=${f("הוספת מונה")} data-add-dialog @close=${()=>this.closeAdd()}>
      ${t?n`<elec-meter-picker mode="register" multi .selected=${this.picked} @change=${e=>this.onPick(e)}></elec-meter-picker>`:d}
      ${t&&this.picked.length?this.renderNames():d}
      ${this.addErrors.length?n`<div class="errs" data-add-errors>${this.addErrors.map(e=>n`<div class="alert err" role="alert">${e}</div>`)}</div>`:d}
      <sw-button slot="footer" variant="primary" data-add-confirm ?disabled=${!this.picked.length||this.adding||this.nameChecks().some(e=>e.duplicate)} @click=${()=>void this.confirmAdd()}>${f("הוספה")}${this.picked.length>1?` (${this.picked.length})`:""}</sw-button>
      <sw-button slot="footer" data-add-cancel @click=${()=>this.closeAdd()}>${f("ביטול")}</sw-button>
    </sw-dialog>`}frame(t,e){return n`<div data-elec="meters" data-state=${t} aria-busy=${t==="loading"?"true":d} style=${t==="ready"?"display:flex;flex-direction:column;gap:14px":d}>${e}</div>`}renderForbidden(){return n`<sw-state-panel state="forbidden" data-elec="meters" data-state="forbidden"></sw-state-panel>`}skeletonRow(t){return n`<div class="row" style="padding:10px 0">${t}</div>`}renderEmpty(t){return n`<sw-state-panel icon="bolt" state="empty" heading=${f("אין מונים עדיין")}>${t}</sw-state-panel>`}renderNoResults(){return n`<sw-state-panel icon="bolt" state="empty" compact heading=${f("לא נמצאו מונים")} data-no-results></sw-state-panel>`}renderCard(t){return n`<elec-meter-card .meterId=${t} ?canManage=${this.access.manage} @close=${()=>this.setParams({meter:null})} @changed=${()=>void this.load(!1)}></elec-meter-card>`}};Qt.styles=[yt,br,W`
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
    `,gr,W`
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
    `,be];xe([c()],Qt.prototype,"picked",2);xe([c()],Qt.prototype,"pickedNames",2);xe([c()],Qt.prototype,"nameTouched",2);xe([c()],Qt.prototype,"adding",2);xe([c()],Qt.prototype,"addErrors",2);Qt=xe([L("elec-meters-page")],Qt);const di={demo:"הדמיה בלבד, הנתונים בדויים",views:"תצוגות",v_power:"הספק",v_reactive_power:"הספק היגבי",v_apparent_power:"הספק מדומה",v_power_factor:"מקדם הספק",v_voltage:"מתח",v_current:"זרם",v_frequency:"תדר",v_energy_import:"מונה צריכה",v_energy_export:"מונה הזרמה לרשת",s_power:"הספק",s_reactive_power:"היגבי",s_apparent_power:"מדומה",s_power_factor:"מקדם",s_voltage:"מתח",s_current:"זרם",s_frequency:"תדר",s_energy_import:"מונה",s_energy_export:"הזרמה",g_power:"הספק",g_phases:"פאזות",g_energy:"אנרגיה",g_quality:"איכות",m_power:"הספק",m_voltage:"מתח",m_current:"זרם",m_power_factor:"מקדם הספק",r_hour:"שעה",r_day:"יום",r_week:"שבוע",r_month:"חודש",calc:"מחושב",calcShort:"מחושב",cap:"קיבולי",ind:"השראותי",capacitive:"קיבולי",inductive:"השראותי",pfNoLoad:"אין עומס, ולכן אין מקדם הספק",st_alert:"עם התראה",st_never:"מעולם לא ספר",al_silent:"לא מדווח",al_voltage:"מתח חריג",al_spread:"אי־איזון",al_pf:"מקדם נמוך",al_gap:"הפרש בלוח",al_limit:"מגבלה נמוכה מדי",al_never:"מעולם לא ספר",ph_silent:"לא מדווח",ph_voltage:"מתח חריג",ph_spread:"אי־איזון",ph_pf:"מקדם נמוך",ph_gap:"הפרש בלוח",ph_limit:"מגבלה",ph_never:"לא ספר",at_silent:"לא מדווח",at_voltage:"מתח {slot}: {v} V",at_spread:"זרם לא מאוזן בין הפאזות: {v}%",at_pf:"מקדם הספק {v}",at_gap:"הפרש של {v}% מול המונים שתחתיו",oneSilent:"מונה אחד בלי קריאה עכשיו",someSilent:"{n} מונים בלי קריאה עכשיו",at_limit:"מדד {v} קילוואט, מעל המגבלה של {l}",at_never:"מונה הצריכה על 0 מאז שהותקן",lim_all:"בלי מונים שמעולם לא ספרו",lim_silent:"אין קריאה יותר מ־{n} דקות",lim_voltage:"מתחת {lo} או מעל {hi} V",lim_spread:"מעל {pct}%, מ־{a} אמפר",lim_pf:"מתחת {pf}, בעומס של ממש",lim_gap:"מעל {gap}% מעומס הלוח",lim_limit:"המונה מודד יותר מהמגבלה שלו",lim_never:"כדאי לבדוק חיווט",allFaults:"כל ההתראות",neverHint:"אם היחידה בשימוש, כדאי לבדוק את החיווט ואת כיוון המשנה.",since:"מאז {t}",sinceStart:"מאז ההתקנה",noAlerts:"אין התראות",noCustomer:"בלי לקוח",neverRead:"עוד לא נקרא",agoS:"לפני {n} שנ׳",agoM1:"לפני דקה",agoM:"לפני {n} דק׳",whySilent:"אין קריאה מ־{time}",whyOld:"הקריאה האחרונה ישנה, מ־{time}",lastWas:"הערך האחרון: {v}",noRead:"אין קריאה",noName:"מונה בלי שם",noReads:"אין קריאות",places:"אזורים",allPlaces:"כל האזורים",fold:"סגירה",unfold:"פתיחה",summary:"סיכום",loadNow:"הספק עכשיו",nowIs:"עכשיו {v}",load24:"הספק ב־24 השעות האחרונות",peakAt:"שיא ב־24 שעות: {v} ב־{time}",partSilentOne:"חלקי, מונה אחד בלי קריאה עכשיו",partSilent:"חלקי, {n} מונים בלי קריאה עכשיו",useToday:"צריכה היום",moreThan:"{n}% יותר מאתמול עד השעה הזאת",lessThan:"{n}% פחות מאתמול עד השעה הזאת",sameAs:"כמו אתמול עד השעה הזאת",outOf:"מתוך {n}",answering:"מדווחים",wall:"כל המונים לפי מצב",alerts:"התראות",search:"מונה, יחידה או לקוח",searchShort:"חיפוש",values:"קבוצת ערכים",groupBy:"קיבוץ",by_floor:"לפי קומה",by_type:"לפי סוג יחידה",by_board:"לפי לוח",stateFilter:"מצב",anyState:"כל המצבים",look:"תצוגה",asList:"רשימה",asTiles:"כל המונים יחד",found:"נמצאו {n}",noMatch:"אין מונים שמתאימים לסינון",clearFilters:"ניקוי הסינון",meter:"מונה",state:"מצב",readAt:"נקרא",last24:"24 שעות",today:"היום",yesterday:"אתמול",month:"מתחילת החודש",spreadV:"אי־איזון מתח",spreadA:"אי־איזון זרם",contd:"המשך",metersN:"{n} מונים",metersOne:"מונה אחד",ofMeters:"{n} מתוך {all} מונים",tl_power:"הספק, kW",tl_phases:"הפאזה העמוסה, A",tl_energy:"היום, קוט״ש",backAll:"חזרה",prevMeter:"המונה הקודם",nextMeter:"המונה הבא",readAgo:"נקרא {t}",parts:"חלקי הדף",noLoad:"אין עומס עכשיו",triSay:"הספק {p} קילוואט, היגבי {q}, מדומה {s}",byPhase:"ערכים לפי פאזה",whole:"כל המונה",spreadShort:"אי־איזון {v}",balance:"איזון",curByPhase:"אי־איזון זרם",voltRange:"מתח בטווח",gapUnder:"הפרש מהמונים שתחתיו",metric:"ערך",range:"טווח",min:"מינימום",avg:"ממוצע",max:"מקסימום",now:"עכשיו",minToMax:"מינימום עד מקסימום",limit:"גבול {v}",feeds:"מוזן מ",model:"דגם",address:"כתובת",chartSay:"מינימום {min}, מקסימום {max}",maxAt:"מקס׳ {v}",minAt:"מינ׳ {v}",between:"בין {a} ל־{b}",takeOut:"הסרת {name}",addMeter:"הוספת מונה",pctPeak:"% מהשיא",compareSay:"השוואת מונים",pickMeters:"אין מונים להשוואה",pickHint:"אפשר לבחור עד {n} מונים.",gap:"הפרש",treeFrom:"לפי ההגדרה איזה מונה מזין איזה",gapWhat:"עומס הלוח פחות סכום המונים שתחתיו: הפסדים, וצרכנים בלי מונה",badUnder:"{n} לבדיקה",badUnder1:"מונה אחד שתחתיו לבדיקה",badUnderN:"{n} מונים שתחתיו לבדיקה",onBoard:"במונה הלוח",sumUnder:"סכום המונים שתחתיו",toMeter:"לדף המונה",allBoards:"כל הלוחות",whyLate:"הקריאה מתעכבת, האחרונה ב־{time}",late:"הקריאה מתעכבת",oldAt:"קריאה מ־{time}",lateAt:"מתעכב, {time}",updated:"עודכן ב־{t}",noPower:"המונים האלה לא מודדים הספק",noToday:"אין נתון להיום",severalMains:"יש כמה מונים ראשיים. עד שיסודר מי מזין את מי, הסכום הוא של היחידות.",severalMainsDash:"יש כמה מונים ראשיים. עד שיסודר מי מזין את מי, אין מספר מדוד.",arrange:"סידור המונים",sumsTitle:"סכומים במסכים",sums_unplaced_mains:"כמה מונים ראשיים שלא סודרו",sums_unplaced_mainsHint:"מה מוצג עד שיסודר מי מזין את מי, גם בדוח החודשי",sums_units:"סכום היחידות",sums_dash:"קו, ומתחתיו מונה וירטואלי",sums_place_sums:"המספרים שמעל רשימת המונים",sums_place_sumsHint:"כשבוחרים קומה, יחידה או אזור",sums_place:"של מה שנבחר",sums_building:"של כל הבניין",noHistory:"עוד לא נאספה היסטוריה",historyOff:"ההיסטוריה עוד לא זמינה במערכת הזאת",historyFailed:"ההיסטוריה לא נטענה",notPlaced:"עוד לא הוגדר מי מזין אותם",others:"מונים נוספים",noBoard:"ישירות מהמונה הזה",mains:"מונים ראשיים",noTree:"עוד לא הוגדר איזה מונה מזין איזה",noTreeHint:"מגדירים פעם אחת, והמערכת מציעה שיוך לכל מונה. אחרי זה מוצגים כאן התרשים וההפרש בכל לוח.",noTreeAsk:"אפשר לבקש ממנהל המערכת להגדיר את זה.",setTree:"להגדרה",changeTree:"שינוי",leftOne:"מונה אחד עוד לא שויך",leftN:"{n} מונים עוד לא שויכו",forM:"נמשך {n} דק׳",forM1:"נמשך דקה",forH:"נמשך {n} שע׳",forH1:"נמשך שעה",forD:"נמשך {n} ימים",noPast:"אין התראות שהסתיימו",openNow:"עכשיו",endedOnes:"הסתיימו",older:"ישנות יותר",changeLimits:"שינוי הגבולות",allNow:"הערכים עכשיו",off:"בקרת המונים עוד לא זמינה",offHint:"השרת של המערכת הזאת עוד לא מספק את הנתונים לדף. שאר דפי החשמל עובדים כרגיל.",toMeters:"לדף המונים",failed:"הנתונים לא נטענו",noMeters:"אין עדיין מונים",noMetersHint:"מחברים מונים בדף המונים, והם יופיעו כאן עם כל הערכים.",noMetersAsk:"אפשר לבקש ממנהל המערכת לחבר מונים.",stoodStill:"הרענון נכשל. הנתונים מ־{t}",cutOff:"אין כרגע קשר לתשתית. הערכים האחרונים מ־{t}",treeTitle:"איזה מונה מזין איזה",allPlaced:"כל המונים שויכו",notPlacedShort:"לא שויכו",notPlacedYet:"עוד לא שויכו",takeAll:"קבלת כל ההצעות ({n})",takeOffer:"קבלת ההצעה",offer:"הצעה: {name}",weakOne:'לשייך מונה אחד ל"{name}"?',weakN:'לשייך {n} מונים ל"{name}"?',weakWhy:'ההצעה נשענת רק על זה שאין בבניין מונה ראשי אחר. כדאי לוודא ש"{name}" באמת מזין את המונים האלה:',weakMore:"{names} ועוד {n}",weakTop:'"{name}" עצמו יסומן כהזנה ראשית.',weakYes:"שיוך",sg_only_main:"המונה הראשי היחיד בבניין",sg_main_name:"לפי השם של המונה הראשי",sg_unit_kind:"לפי סוג היחידה",sg_floor:"לפי הקומה",sg_shared:"מונה של מערכת משותפת",fromOutside:"הזנה ראשית",boards:"לוחות ומונים ראשיים",otherMeters:"שאר המונים",feederOf:"מי מזין את {name}",fedBy:"מוזנים מ־",notChosen:"בחירה",pickedOne:"נבחר מונה אחד",pickedN:"נבחרו {n} מונים",pickMany:"בחירת כמה מונים",pickSome:"סמנו את המונים",pickDone:"סיום הבחירה",changesOne:"שינוי אחד עוד לא נשמר",changesN:"{n} שינויים עוד לא נשמרו",treeConflict:"ההגדרה השתנתה בינתיים. הרשימה עודכנה, והשינויים שלך עוד לא נשמרו.",treeCycle:"המונים האלה מזינים זה את זה במעגל: {names}",paused:"מושהה",save:"שמירה",saved:"נשמר",undo:"ביטול השינויים",offSettings:"השרת של המערכת הזאת עוד לא תומך בהגדרה הזאת.",alertsTitle:"התראות מונים",sendMessage:"הודעה",whoGets:"למי ואיך נשלחות ההודעות",timing:"זמנים",timingHint:"אחרי כמה זמן התראה נפתחת ונסגרת",allowed:"בין {min} ל־{max}",all:"הכול",nothingFound:"לא נמצא מונה",minutes:"דק׳",months:"חודשים",set_silent:"גם ברשימת המונים, בבקרה ובדוח",set_spread:"הפרש הזרם בין הפאזות",set_pf:"מקדם הספק נמוך",set_gap:"ההפרש בין לוח למונים שהוא מזין",set_never:"המונה לא ספר מאז שחובר",f_voltage_nominal:"מתח תקין",f_voltage_pct:"חריגה מותרת",f_spread_pct:"הפרש מותר",f_spread_min_a:"החל מזרם של",f_pf_min_pct:"לא פחות מ־",f_pf_min_kva:"החל מעומס של",f_gap_pct:"הפרש מותר",f_gap_min_kw:"החל מעומס של",f_stale_after_minutes:"לא מדווח אחרי",f_start_minutes:"נפתחת אחרי",f_end_minutes:"נסגרת אחרי",f_keep_months:"נשמרת במשך",counterNow:"קריאה נוכחית",kwh:"קוט״ש",view_live:"עכשיו, גרפים וצריכה",view_care:"קריאות, כיול וניהול",mid_charts:"גרפים וצריכה",allValues:"לכל הערכים",noLive:"אין ערכים חיים למונה הזה",noLiveHint:"אפשר לחבר אותם באשף הוספת המונים.",gone:"המונה לא נמצא",meters:"מונים",loadTitle:"הספק עכשיו",of_main:"מונה ראשי",hasAlert:"התראה: {name}",moreAlerts:"{name} ועוד {n}",inTwo:"בשני חשבונות",inMany:"ב־{n} חשבונות",data:"תקשורת ודגם",b_name:"מגדל הגפן",n_house:"ועד הבית",acc_shared:"שטחים משותפים",t_business:"מסחרי 2026",t_home:"ביתי 2026",t_shared:"שטחים משותפים 2026",w_address:"מגדל הגפן, {unit}",ep_note:"המונה הוחלף בשיפוץ החנות",rd_note:"קריאה לפני הכיול",by_name:"רוני, תחזוקה",n_new1:"לוחות סולאריים",n_new2:"משאבת כיבוי",fl_p1:"חניון",fl_f0:"קומת קרקע",fl_roof:"גג",floorN:"קומה {n}",ty_board:"לוח חשמל",ty_shop:"חנות",ty_office:"משרד",ty_apt:"דירה",ty_room:"חדר מלון",ty_ev:"חניה",ty_store:"מחסן",ty_shared:"שטח משותף",unit:"{type} {n}",family:"משפחת {name}",hotel:"מלון הגפן",n_main:"לוח ראשי",n_b_shop:"לוח מסחר",n_b_office:"לוח משרדים",n_b_a:"לוח דירות א׳",n_b_b:"לוח דירות ב׳",n_b_hotel:"לוח מלון",n_b_park:"לוח חניון",n_b_shared:"לוח ציבורי",n_chill1:"צ׳ילר 1",n_chill2:"צ׳ילר 2",n_air:"יחידות אוויר",n_lift1:"מעלית 1",n_lift2:"מעלית 2",n_pumps:"משאבות מים",n_fans:"מפוחי חניון",n_lights:"תאורה ציבורית",n_lobby:"לובי",n_comm:"חדר תקשורת",names:"אלון,ברק,גלעד,דרור,הדר,ורדי,זוהר,חרמון,טל,ירדן,כרמל,לביא,מור,נחל,סלע,ערבה,פלג,צור,קשת,רותם,שקד,תמר,אורן,בשן,גפן,דקל,הראל,ארז,ניר,אגוז,רימון,שחר,אשל,דולב,תבור",shops:"מאפיית השחר,קפה הכיכר,אופטיקה בהיר,מרקט ליד הבית,מכבסת הצוק,פרחי הגיא,ספרי הנמל,גלידה בשדרה",offices:"קו אדריכלים,נתיב ייעוץ,רימון הנדסה,מעוף שיווק,תבור רואי חשבון,אלומה תוכנה,דגן ביטוח,,שביט מדיה",w_main:"מונה ראשי של מתחם המגורים, המסחר והמלונאות, הזנה צפונית מתחנת השנאה",w_shop:"חנות 1 ו־1א׳ (מאוחדות) עם מחסן קירור אחורי וגלריה",w_customer:"מאפיית השחר והבנים מסחר, ייבוא ושיווק (2019) בע״מ",w_short:"א׳",w_code:"QF-GF-03/B-EXT.RETAIL_0003",x_long:"מונה חנות 12 Main Feeder QF-12/B, מזגנים ומקררים באגף המזרחי",x_board:"לוח מכונות גג Rooftop MCC-07/B, קירור ואוורור של כל המתחם",x_unit:"חדר 304 / אגף מזרחי"},ci=Zi("en","i18n/meter-control","en");tr("i18n/meter-control",{he:di,en:ci});const u=(t,e)=>Rs((Qi(["en"])==="en"?ci[t]:void 0)??di[t],e),Ko=W`
  :host {
    --mc-1: color-mix(in oklab, var(--sw-circuit-1) 95%, black);
    --mc-2: color-mix(in oklab, var(--sw-circuit-2) 85%, black);
    --mc-3: color-mix(in oklab, var(--sw-circuit-6) 86%, black);
    --mc-4: color-mix(in oklab, var(--sw-circuit-4) 93%, black);
    --mc-soft: color-mix(in oklab, var(--sw-text-3) 60%, transparent);
  }
`,bd=W`
  background: var(--sw-surface);
  border: thin solid var(--sw-border);
  border-radius: var(--sw-r-lg);
  box-shadow: var(--sw-shadow-2), inset 0 0.06rem 0 var(--sw-highlight);
  -webkit-backdrop-filter: var(--sw-glass-blur-sheet);
  backdrop-filter: var(--sw-glass-blur-sheet);
`,gd=W`
  .num {
    direction: ltr;
    unicode-bidi: isolate;
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .u {
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-regular);
    color: var(--sw-text-3);
    margin-inline-start: 0.25em;
  }
  .cut {
    min-inline-size: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .mut {
    color: var(--sw-text-3);
  }
  .zero {
    color: var(--sw-text-3);
    font-weight: var(--sw-fw-regular);
  }
  .key {
    display: inline-block;
    flex: none;
    inline-size: 0.6rem;
    block-size: 0.6rem;
    border-radius: 50%;
    background: var(--c, var(--mc-1));
  }
  .t1 {
    --c: var(--mc-1);
  }
  .t2 {
    --c: var(--mc-2);
  }
  .t3 {
    --c: var(--mc-3);
  }
  .t4 {
    --c: var(--mc-4);
  }
  /* a value the screen worked out itself */
  .calc {
    flex: none;
    padding-inline: 0.4em;
    border-radius: var(--sw-r-pill);
    background: var(--sw-surface-3);
    color: var(--sw-text-3);
    font-size: var(--sw-fs-2xs);
    font-weight: var(--sw-fw-medium);
    line-height: 1.6;
    white-space: nowrap;
  }
  .chip {
    display: inline-flex;
    align-items: center;
    gap: 0.35em;
    max-inline-size: 100%;
    padding: 0.1em 0.65em;
    border-radius: var(--sw-r-pill);
    font-size: var(--sw-fs-xs);
    font-weight: var(--sw-fw-semibold);
    line-height: 1.6;
    white-space: nowrap;
    background: var(--sw-surface-3);
    color: var(--sw-text-2);
  }
  .chip.ok {
    background: var(--sw-success-soft);
    color: var(--sw-success-text);
  }
  .chip.alert {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .chip.silent {
    background: var(--sw-warning-soft);
    color: var(--sw-warning-text);
  }
  .bad {
    color: var(--sw-warning-text);
  }
  .linkbtn {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-1);
    min-inline-size: 0;
    max-inline-size: 100%;
    padding: 0;
    border: 0;
    background: none;
    color: var(--sw-accent-text);
    font: inherit;
    font-weight: var(--sw-fw-semibold);
    text-align: start;
    text-decoration: none;
    cursor: pointer;
  }
  .linkbtn:focus-visible {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: 0.15rem;
    border-radius: var(--sw-r-2xs);
  }
  @media (hover: hover) and (pointer: fine) {
    .linkbtn:hover {
      text-decoration: underline;
      text-underline-offset: 0.2em;
    }
  }
  .sr {
    position: absolute;
    inline-size: 1em;
    block-size: 1em;
    overflow: hidden;
    clip-path: inset(50%);
    white-space: nowrap;
  }
`;var Yo=Object.defineProperty,Go=Object.getOwnPropertyDescriptor,ot=(t,e,s,i)=>{for(var r=i>1?void 0:i?Go(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&Yo(e,s,r),r};const Ra=t=>String(t).padStart(2,"0"),ze=t=>`${Ra(new Date(t).getHours())}:${Ra(new Date(t).getMinutes())}`,Ye=t=>`${new Date(t).getDate()}.${new Date(t).getMonth()+1}`,La=1728e5;let et=class extends vt{constructor(){super(...arguments),this.lines=[],this.refs=[],this.unit="",this.label="",this.digits=1,this.from=0,this.to=1,this.zero=!1,this.band=!1,this.marks=!1,this.small=!1,this.w=0,this.h=0,this.hot=-1,this.said=""}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(([t])=>{const e=Math.round(t?.contentRect.width??0),s=Math.round(t?.contentRect.height??0);(e!==this.w||s!==this.h)&&(this.w=e,this.h=s)}),this.ro.observe(this)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}get base(){return this.lines.reduce((t,e)=>e.points.length>t.length?e.points:t,[])}move(t,e,s){const i=this.base;if(!i.length)return;const r=this.from+(t-this.getBoundingClientRect().left-e)/s*(this.to-this.from);let o=0;i.forEach((l,h)=>{Math.abs(l.t-r)<Math.abs((i[o]?.t??0)-r)&&(o=h)}),this.hot=o}onKey(t){const e=this.base.length,s={ArrowLeft:-1,ArrowRight:1,Home:-e,End:e}[t.key];if(s===void 0||!e)return;t.preventDefault(),this.hot=Math.min(e-1,Math.max(0,(this.hot<0?e-1:this.hot)+s));const i=this.base[this.hot];this.said=`${this.when(i.t)}. ${this.lines.map(r=>`${this.lines.length>1?`${r.name}: `:""}${this.valueAt(r,i.t)}`).join(", ")}`}quiet(){this.hot=-1,this.said=""}when(t){return`${this.to-this.from>La?`${Ye(t)} `:""}${ze(t)}`}valueAt(t,e){const s=Fe(t.points,e)?.v;return s==null?u("noRead"):`${Ue(s,this.digits)} ${this.unit}`}render(){const{w:t,h:e}=this;if(t<60||e<40)return n`<div class="box"></div>`;const s=$=>Ue($,this.digits),i=this.lines.flatMap($=>$.points.filter(E=>E.v!==null).flatMap(E=>[E.v,...this.band&&E.lo!==void 0?[E.lo,E.hi]:[]])).concat(this.refs.map($=>$.v));let r=i.length?Math.min(...i):0,o=i.length?Math.max(...i):1;this.zero&&(r=Math.min(0,r)),o-r<1e-6&&(o=r+(Math.abs(r)*.02||1));const l=ln(r,o,Math.max(2,Math.min(5,Math.floor(e/44))));r=Math.min(r,l[0]??r),o=Math.max(o,l.at(-1)??o);const h=Math.max(0,...l.map($=>(String($).split(".")[1]??"").length)),m=l.map($=>Ue($,Math.min(2,h))),p=this.lines.filter($=>$.tone!=="soft").length>1,v=Math.max(...m.map($=>$.length))*6.4+10,y=p&&t>420?Math.min(t*.2,Math.max(...this.lines.map($=>$.name.length))*7+18):10,_=Math.max(4,Math.floor((y-18)/7)),x=this.marks?20:10,g=20,D=t-v-y,U=e-x-g,is=Math.max(1,Math.ceil(13/(U/Math.max(1,l.length-1)))),q=$=>v+($-this.from)/(this.to-this.from)*D,G=$=>x+(1-($-r)/(o-r))*U,Bt=this.lines[0],ut=Bt?fa(this.band?Bt.points:Bt.points.map(({t:$,v:E})=>({t:$,v:E}))):null,je=$=>$.reduce((E,A)=>(A.v===null?E.push([]):E.at(-1).push(A),E),[[]]).filter(E=>E.length),Ee=($,E)=>$.map((A,de)=>`${de?"L":"M"}${q(A.t).toFixed(1)} ${G(E(A)).toFixed(1)}`).join(""),Oe=($,E)=>[...$].reverse().map(A=>`L${q(A.t).toFixed(1)} ${G(E(A)).toFixed(1)}`).join(""),Mt=this.lines.filter($=>$.tone!=="soft"),O=this.gapsOf(this.base.map($=>({t:$.t,v:Mt.some(E=>Fe(E.points,$.t)?.v!=null)?0:null}))),Se=p&&y>20?this.endNames(G,x,x+U):[],Ct=this.hot>=0?this.base[this.hot]:void 0,le=[this.label,...Mt.map($=>{const E=fa($.points.map(({t:de,v:ce})=>({t:de,v:ce}))),A=E?u("chartSay",{min:`${s(E.min.v)} ${this.unit}`,max:`${s(E.max.v)} ${this.unit}`}):u("noReads");return Mt.length>1?`${$.name}: ${A}`:A})].join(". ");return n`<div class="box">
      <svg viewBox="0 0 ${t} ${e}" role="img" tabindex="0" aria-label=${le} data-mc-chart
        @pointermove=${$=>this.move($.clientX,v,D)} @pointerdown=${$=>this.move($.clientX,v,D)}
        @pointerleave=${$=>$.pointerType!=="touch"&&this.quiet()} @blur=${()=>this.quiet()} @keydown=${$=>this.onKey($)}>
        <defs><pattern id="none" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="7" fill="var(--sw-border-strong)"></rect></pattern></defs>
        ${l.map(($,E)=>I`<line class="grid" x1=${v} x2=${v+D} y1=${G($)} y2=${G($)}></line>${E%is?d:I`<text x=${v-8} y=${G($)+4} text-anchor="end">${m[E]}</text>`}`)}
        ${dn(this.from,this.to,D).map($=>I`<text x=${Math.min(v+D-14,Math.max(v+14,q($)))} y=${e-4} text-anchor="middle">${this.to-this.from<=La?ze($):Ye($)}</text>`)}
        ${O.map($=>I`<rect x=${q($.from)} y=${x} width=${Math.max(2,q($.to)-q($.from))} height=${U} fill="url(#none)"></rect>${q($.to)-q($.from)>90?I`<text class="name halo" x=${(q($.from)+q($.to))/2} y=${x+U/2} text-anchor="middle">${u("noReads")}</text>`:d}`)}
        ${[...this.lines].reverse().map($=>I`<g class=${$.tone==="soft"?"soft":`t${$.tone}`}>
          ${je($.points).map(E=>I`${this.band&&$.tone!=="soft"&&E[0]?.lo!==void 0?I`<path class="wash" d=${`${Ee(E,A=>A.hi??A.v)}${Oe(E,A=>A.lo??A.v)}Z`}></path>`:d}
            ${this.small&&$===Bt?I`<path class="wash" d=${`${Ee(E,A=>A.v)}L${q(E.at(-1)?.t??0)} ${G(r)}L${q(E[0]?.t??0)} ${G(r)}Z`}></path>`:d}
            ${E.length>1?I`<path class="line" d=${Ee(E,A=>A.v)}></path>`:I`<circle class="dot" r="3" cx=${q(E[0]?.t??0)} cy=${G(E[0]?.v)}></circle>`}`)}
          ${$.tone!=="soft"?je($.points).slice(-1).map(E=>I`<circle class="dot" r="4.5" cx=${q(E.at(-1)?.t??0)} cy=${G(E.at(-1)?.v)}></circle>`):d}</g>`)}
        ${this.refs.map($=>I`<line class="ref" x1=${v} x2=${v+D} y1=${G($.v)} y2=${G($.v)}></line><text class="mark halo" x=${v+6} y=${G($.v)-5}>${$.label}</text>`)}
        ${this.marks&&ut&&ut.max.v-ut.min.v>1e-6?I`<g class="t1">${this.mark(q(ut.max.t),G(ut.max.v),u("maxAt",{v:s(ut.max.v)}),-9,v,D)}${this.mark(q(ut.min.t),G(ut.min.v),u("minAt",{v:s(ut.min.v)}),G(ut.min.v)+18>x+U?-9:16,v,D)}</g>`:d}
        ${Se.map($=>I`<g class="t${$.tone}">${Math.abs($.y-$.at)>3?I`<path class="cross" d=${`M${v+D+6} ${$.at}L${v+D+13} ${$.y}`}></path>`:d}<text class="name" x=${v+D+15} y=${$.y+4}>${$.name.length>_?`${$.name.slice(0,_-1)}…`:$.name}</text></g>`)}
        ${Ct?I`<line class="cross" x1=${q(Ct.t)} x2=${q(Ct.t)} y1=${x} y2=${x+U}></line>${this.lines.map($=>{const E=Fe($.points,Ct.t);return E?.v==null?d:I`<g class=${$.tone==="soft"?"soft":`t${$.tone}`}><circle class="dot" r="4.5" cx=${q(E.t)} cy=${G(E.v)}></circle></g>`})}`:d}
      </svg>
      ${Ct?this.tip(Ct,q(Ct.t),t,s):d}<span style=${er} role="status">${this.said}</span>
    </div>`}mark(t,e,s,i,r,o){const l=s.length*3.4;return I`<circle class="dot" r="4" cx=${t} cy=${e}></circle><text class="mark halo" x=${Math.min(r+o-l,Math.max(r+l,t))} y=${e+i} text-anchor="middle">${s}</text>`}gapsOf(t){const e=[];return t.forEach((s,i)=>{if(s.v!==null)return;const r=i?t[i-1].t:s.t,o=t[i+1]?.t??this.to,l=e.at(-1);l&&l.to>r?l.to=o:e.push({from:r,to:o})}),e}endNames(t,e,s){const r=this.lines.filter(l=>l.tone!=="soft").map(l=>{const h=[...l.points].reverse().find(m=>m.v!==null)?.v;return{name:l.name,tone:l.tone,at:h==null?s:t(h),y:h==null?s:t(h)}}).sort((l,h)=>l.y-h.y);return r.forEach((l,h)=>{const m=r[h-1];l.y=Math.max(l.y,m?m.y+16:e)}),(r.at(-1)?.y??0)-s>0&&[...r].reverse().forEach((l,h,m)=>{const p=m[h-1];l.y=Math.min(l.y,p?p.y-16:s)}),r}tip(t,e,s,i){const r=e>s/2?`right:${Math.round(s-e+12)}px`:`left:${Math.round(e+12)}px`;return n`<div class="tip" aria-hidden="true" style=${r} data-mc-tip>
      <b>${this.when(t.t)}</b>
      ${this.lines.map(o=>{const l=Fe(o.points,t.t);return n`<i class=${o.tone==="soft"?"soft":`t${o.tone}`}></i><span>${o.name}</span><strong>${this.valueAt(o,t.t)}</strong>
          ${this.band&&this.lines.length===1&&l?.lo!==void 0&&l.hi!==void 0&&l.hi-l.lo>1e-6?n`<small>${u("between",{a:i(l.lo),b:i(l.hi)})}</small>`:d}`})}
    </div>`}};et.styles=[Ko,W`
      :host {
        display: block;
        position: relative;
        min-inline-size: 0;
        min-block-size: 0;
        block-size: 100%;
        direction: ltr;
      }
      .box {
        position: absolute;
        inset: 0;
      }
      svg {
        display: block;
        inline-size: 100%;
        block-size: 100%;
        overflow: visible;
        touch-action: pan-y;
      }
      svg:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: 0.15rem;
        border-radius: var(--sw-r-2xs);
      }
      text {
        fill: var(--sw-text-3);
        font-family: inherit;
        font-size: var(--sw-fs-xs);
        font-variant-numeric: tabular-nums;
      }
      text.name,
      text.mark {
        fill: var(--sw-text-2);
        font-weight: var(--sw-fw-semibold);
      }
      .halo {
        paint-order: stroke;
        stroke: var(--sw-surface-solid);
        stroke-width: 3;
        stroke-linejoin: round;
      }
      .grid {
        stroke: var(--sw-border);
        stroke-width: 1;
        shape-rendering: crispEdges;
      }
      .ref {
        stroke: var(--sw-text-2);
        stroke-width: 1.5;
        stroke-dasharray: 6 4;
      }
      .line {
        fill: none;
        stroke: var(--c);
        stroke-width: 2;
        stroke-linejoin: round;
        stroke-linecap: round;
      }
      .soft .line {
        stroke-width: 1.5;
      }
      .wash {
        fill: var(--c);
        opacity: 0.13;
      }
      .dot {
        fill: var(--c);
        stroke: var(--sw-surface-solid);
        stroke-width: 2;
      }
      .cross {
        stroke: var(--sw-text-3);
        stroke-width: 1;
      }
      .t1 {
        --c: var(--mc-1);
      }
      .t2 {
        --c: var(--mc-2);
      }
      .t3 {
        --c: var(--mc-3);
      }
      .t4 {
        --c: var(--mc-4);
      }
      .soft {
        --c: var(--mc-soft);
      }
      .tip {
        position: absolute;
        inset-block-start: 0;
        z-index: 2;
        display: grid;
        grid-template-columns: auto auto auto;
        gap: 0.1rem 0.5rem;
        align-items: center;
        padding: 0.45rem 0.65rem;
        border-radius: var(--sw-r-sm);
        background: var(--sw-toast-bg);
        color: var(--sw-toast-text);
        font-size: var(--sw-fs-sm);
        line-height: 1.4;
        white-space: nowrap;
        pointer-events: none;
        box-shadow: var(--sw-shadow-2);
      }
      .tip b {
        grid-column: 1 / -1;
        font-weight: var(--sw-fw-medium);
        font-size: var(--sw-fs-xs);
        opacity: 0.85;
      }
      .tip i {
        inline-size: 0.8rem;
        block-size: 0.18rem;
        border-radius: var(--sw-r-pill);
        background: var(--c);
      }
      .tip strong {
        font-weight: var(--sw-fw-semibold);
        font-variant-numeric: tabular-nums;
        text-align: end;
      }
      .tip small {
        grid-column: 2 / -1;
        font-size: var(--sw-fs-xs);
        opacity: 0.85;
      }
    `];ot([k({attribute:!1})],et.prototype,"lines",2);ot([k({attribute:!1})],et.prototype,"refs",2);ot([k()],et.prototype,"unit",2);ot([k()],et.prototype,"label",2);ot([k({type:Number})],et.prototype,"digits",2);ot([k({type:Number})],et.prototype,"from",2);ot([k({type:Number})],et.prototype,"to",2);ot([k({type:Boolean})],et.prototype,"zero",2);ot([k({type:Boolean})],et.prototype,"band",2);ot([k({type:Boolean})],et.prototype,"marks",2);ot([k({type:Boolean,reflect:!0})],et.prototype,"small",2);ot([c()],et.prototype,"w",2);ot([c()],et.prototype,"h",2);ot([c()],et.prototype,"hot",2);ot([c()],et.prototype,"said",2);et=ot([L("mc-chart")],et);let hi=0;const Ge=()=>Date.now()+hi,wd=t=>void(hi=Date.parse(t)-Date.now()),yd=(t,e,s=!1)=>{t.dispatchEvent(new CustomEvent("mc-go",{detail:{patch:e,push:s},bubbles:!0,composed:!0}))},pi="/infra/electricity/control",_d=(t={})=>`#${pi}${Object.keys(t).length?`?${new URLSearchParams(t).toString()}`:""}`;function kd(t,e){if(e)return R.meter(t,e);const s=sr(),i=new URLSearchParams(s.segments[2]==="control"?s.params:void 0);return i.set("meter",t),i.delete("part"),`#${pi}?${i.toString()}`}const xd=t=>u(`v_${t}`),ui=t=>t==="energy_import"||t==="energy_export"?u("kwh"):cn[t],Xe=t=>u(`al_${t}`),Xo={silent:"offline",voltage:"bolt",spread:"signal",pf:"activity",gap:"route",limit:"arrowUp",never:"power"};function Jo(t){if(t===null)return u("neverRead");const e=Math.max(1,Math.round((Ge()-t)/1e3));return e<60?u("agoS",{n:e}):e<90?u("agoM1"):e<3600?u("agoM",{n:Math.round(e/60)}):Je(t)}function Je(t){return new Date(Ge()).toDateString()===new Date(t).toDateString()?ze(t):ze(t)==="00:00"?Ye(t):`${Ye(t)} ${ze(t)}`}function Ed(t){const e=Math.max(1,Math.round(t/6e4)),[s,i,r]=e<60?["forM","forM1",e]:e<2880?["forH","forH1",Math.round(e/60)]:["forD","forD",Math.round(e/1440)];return u(r===1?i:s,{n:r})}function Od(t,e){return t.status==="paused"||e===null&&!hn(t)?"":e!==null&&pn(t)?u("lateAt",{time:Je(e)}):e!==null&&un(t)?u("oldAt",{time:Je(e)}):Jo(e)}const Sd=t=>t===1?u("partSilentOne"):u("partSilent",{n:t});function ys(t,e){const s=t.readAt?Je(t.readAt):"",i=t.readAt===null?u("noRead"):u(t.state==="late"?"whyLate":t.state==="old"||t.reason==="old_reading"?"whyOld":"whySilent",{time:s});return t.last===null?i:`${i}. ${u("lastWas",{v:`${Cs(e,t.last)} ${ui(e)}`.trim()})}`}const Pd=(t,e)=>t===null||!e||e<0?"–":t>0&&t/e<.005?"<1%":`${Math.round(t/e*100)}%`;function Qo(t,e,s=!1){const i=va(t)?t.last:t.value;if(i===null)return n`<span class="num mut" style="color:var(--sw-text-3)" title=${ys(t,e)} aria-label=${ys(t,e)} role="img">–</span>`;const r=Number(Cs(e,i).replace(/[^\d.]/g,""))===0,o=ui(e);return s&&e.startsWith("energy")?n`${Qo(t,e)}<span class="u">${o}</span>`:n`<span class="num ${r?"zero":""}" title=${va(t)?ys(t,e):d} style="direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums;white-space:nowrap${r||t.state==="old"?";color:var(--sw-text-3);font-weight:400":""}">${Cs(e,i)}${s&&o?n`<span class="u">${o}</span>`:d}</span>`}const Zo={reporting:"ok",stale:"silent",paused:""},Md=t=>n`<span class="chip ${Zo[t.status]}" data-status=${t.status}>${Ie[t.status]}</span>`;function tl(t){const e=t.filter(s=>s.kind!=="silent");return e[0]?e.length>1?u("moreAlerts",{name:Xe(e[0].kind),n:e.length-1}):Xe(e[0].kind):""}const Cd=(t,e)=>[Ie[t.status],tl(e)].filter(Boolean).join(", "),zd=(t=!1)=>n`<span class="calc">${u(t?"calcShort":"calc")}</span>`,Nd=()=>parseFloat(getComputedStyle(document.documentElement).fontSize)||16,ja=t=>Math.round(t).toLocaleString("en-US");function Td(t){switch(t.kind){case"voltage":return u("at_voltage",{slot:t.slot?`L${t.slot}`:"",v:(t.value??0).toFixed(1)});case"spread":return u("at_spread",{v:Math.round(t.value??0)});case"pf":return u("at_pf",{v:(t.value??0).toFixed(2)});case"gap":return u("at_gap",{v:Ue(t.value??0,1)});case"limit":return u("at_limit",{v:ja(t.value??0),l:ja(t.limit??0)});case"never":return u("at_never");default:return u("at_silent")}}const Dd=t=>t.kind==="never"?u("lim_never"):t.kind==="limit"?u("lim_limit"):t.kind==="gap"&&t.missing?t.missing===1?u("oneSilent"):u("someSilent",{n:t.missing}):"";function Id(t,e=96,s=22){const i=t.flatMap(v=>v.v===null?[]:[v.v]),r=Math.max(...i,0),o=Math.min(...i,0);if(r-o<=0)return n`<svg width=${e} height=${s} aria-hidden="true" style="display:block"><line x1="0" x2=${e} y1=${s-2} y2=${s-2} stroke="var(--sw-border-strong)" stroke-width="1.5" stroke-dasharray=${i.length?"":"2 3"}></line></svg>`;const l=v=>v/Math.max(1,t.length-1)*e,h=v=>s-2-(v-o)/(r-o)*(s-4);let m="",p=!1;return t.forEach((v,y)=>{v.v===null?p=!1:(m+=`${p?"L":"M"}${l(y).toFixed(1)} ${h(v.v).toFixed(1)}${!p&&t[y+1]?.v==null?"h1.5":""}`,p=!0)}),n`<svg width=${e} height=${s} viewBox="0 0 ${e} ${s}" aria-hidden="true" style="display:block">${I`<path d=${m} fill="none" stroke="color-mix(in oklab, var(--sw-circuit-1) 95%, black)" stroke-width="1.5" stroke-linejoin="round"></path>`}</svg>`}const Rd=t=>t.phase==="loading"?n`<sw-state-panel compact state="loading"></sw-state-panel>`:t.phase==="error"?n`<sw-state-panel compact state="error" heading=${u("historyFailed")} hint=${t.error}></sw-state-panel>`:n`<sw-state-panel compact state="empty" icon="activity" heading=${u(t.phase==="off"?"historyOff":"noHistory")}></sw-state-panel>`;class Ld{constructor(e,s){this.host=e,this.selector=s,this.w=0,this.h=0,this.el=null,e.addController(this)}hostConnected(){this.ro=new ResizeObserver(([e])=>{const s=Math.floor(e?.contentRect.width??0),i=Math.floor(e?.contentRect.height??0);s===this.w&&i===this.h||(this.w=s,this.h=i,this.host.requestUpdate())})}hostUpdated(){const e=this.host.shadowRoot?.querySelector(this.selector)??null;e!==this.el&&(this.el&&this.ro?.unobserve(this.el),this.el=e,e&&this.ro?.observe(e))}hostDisconnected(){this.ro?.disconnect(),this.el=null}}const jd=["power","phases","energy","quality"];var el=Object.defineProperty,sl=Object.getOwnPropertyDescriptor,$t=(t,e,s,i)=>{for(var r=i>1?void 0:i?sl(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&el(e,s,r),r};const al={silent:["stale_after_minutes"],voltage:["alert_voltage_nominal","alert_voltage_pct"],spread:["alert_spread_pct","alert_spread_min_a"],pf:["alert_pf_min_pct","alert_pf_min_kva"],gap:["alert_gap_pct","alert_gap_min_kw"],never:[]},mi=["alert_start_minutes","alert_end_minutes","alert_keep_months"],il={get stale_after_minutes(){return u("minutes")},alert_voltage_nominal:"V",alert_voltage_pct:"%",alert_spread_pct:"%",alert_spread_min_a:"A",alert_pf_min_pct:"",alert_pf_min_kva:"kVA",alert_gap_pct:"%",alert_gap_min_kw:"kW",get alert_start_minutes(){return u("minutes")},get alert_end_minutes(){return u("minutes")},get alert_keep_months(){return u("months")}},fi=new Set(["alert_pf_min_pct"]),rl=new Set([...mi,"stale_after_minutes"]),nl=6,_s=(t,e)=>String(fi.has(t)?e/100:e),Pe=(t,e)=>e.trim()===""?NaN:fi.has(t)?Math.round(Number(e)*100):Number(e);let nt=class extends vt{constructor(){super(...arguments),this.bubbleSkin=new Ut(this),this.data=null,this.messages=null,this.phase="loading",this.error="",this.values={},this.sends={},this.saving=!1,this.saveError="",this.saved=!1,this.access=j(),this.meters=null,this.asked=null,this.all=!1}connectedCallback(){super.connectedCallback(),this.stop=Ze(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}take(t){this.data=t,this.values=Object.fromEntries(vs.map(e=>[e,_s(e,t.values[e])]))}async load(){this.phase="loading";try{const[t,e]=await Promise.all([qt().limits(),qt().messages()]);this.take(t),this.messages=e,this.sends={},this.phase="ready",await this.loadMeters()}catch(t){this.phase=ti(t)?"off":"error",this.error=tt(t)}}async loadMeters(){this.meters=await Qe().catch(()=>null)}problem(t){const e=Pe(t,this.values[t]??""),[s,i]=this.data?.ranges[t]??[NaN,NaN];return Number.isNaN(e)||e<s||e>i||rl.has(t)&&!Number.isInteger(e)?u("allowed",{min:_s(t,s),max:_s(t,i)}):""}changed(){const t={};for(const e of vs)!this.problem(e)&&Pe(e,this.values[e]??"")!==this.data?.values[e]&&(t[e]=Pe(e,this.values[e]??""));return t}turned(){return $a.filter(t=>this.sends[t]!==void 0&&this.messages?.[t]&&this.sends[t]!==this.messages[t]?.enabled)}async save(){const t=this.changed();if(!this.saving){this.saving=!0,this.saveError="",this.saved=!1;try{Object.keys(t).length&&this.take(await qt().saveLimits(t));for(const e of this.turned()){const s=await qt().saveMessage(e,!!this.sends[e],this.messages?.[e]?.revision??0);this.messages={...this.messages??{},[e]:s}}this.sends={},this.saved=!0}catch(e){this.saveError=tt(e)}finally{this.saving=!1}}}field(t){const e=this.problem(t),s=u(`f_${t.replace("alert_","")}`);return n`<sw-field label=${s} unit=${il[t]||d}><input class="ltr ${e?"err":""}" inputmode="decimal" data-limit=${t} aria-label=${s} aria-invalid=${e?"true":"false"} ?disabled=${!this.data?.editable} .value=${this.values[t]??""}
      @input=${i=>{this.saved=!1,this.values={...this.values,[t]:i.target.value}}} />${e?n`<div class="msg" role="alert" slot="message" data-limit-error=${t}>${e}</div>`:d}</sw-field>`}volts(){const[t,e]=[Pe("alert_voltage_nominal",this.values.alert_voltage_nominal??""),Pe("alert_voltage_pct",this.values.alert_voltage_pct??"")];return Number.isNaN(t)||Number.isNaN(e)?"":`${Math.round(t-t*e/100)}–${Math.round(t+t*e/100)} V`}own(){if(!this.meters?.length)return d;const t=this.meters.filter(s=>s.silent_after),e=this.all?t:t.slice(0,nl);return n`<div class="own" data-own-times>${e.map(s=>n`<button class="btn sm" data-own-time=${s.id} @click=${()=>this.asked=[s]}>${s.name}<span class="mut">${me(s.silent_after??0)}</span></button>`)}
      ${t.length>e.length?n`<button class="btn sm ghost" data-own-more @click=${()=>this.all=!0}>${f("עוד {n} מונים",{n:t.length-e.length})}</button>`:d}
      <button class="btn sm ghost" data-own-add @click=${()=>this.asked=this.meters}><sw-icon name="plus" size="16"></sw-icon>${f("זמן אחר למונה")}</button></div>`}kind(t){const e=this.messages?.[t],s=t==="voltage"?this.volts():u(`set_${t}`);return n`<div class="r" role="group" aria-label=${Xe(t)} data-alert-kind=${t}><sw-icon name=${Xo[t]} size="20"></sw-icon><div class="who"><b>${Xe(t)}</b><small>${s}</small></div>
      <div class="fields">${al[t].map(i=>this.field(i))}</div>
      <span class="send">${e?n`<sw-toggle label=${u("sendMessage")} .checked=${this.sends[t]??e.enabled} ?disabled=${this.saving} data-alert-message=${t} @change=${i=>{this.saved=!1,this.sends={...this.sends,[t]:i.detail.checked}}}></sw-toggle>`:d}</span>${t==="silent"?this.own():d}</div>`}render(){if(!this.access.manage)return n`<sw-state-panel state="forbidden" data-elec="meter-alerts" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<sw-state-panel state="loading" data-elec="meter-alerts" data-state="loading"></sw-state-panel>`;if(this.phase==="off")return n`<sw-state-panel state="empty" icon="warning" data-elec="meter-alerts" data-state="off" heading=${u("off")} hint=${u("offSettings")}></sw-state-panel>`;if(this.phase==="error"||!this.data)return n`<sw-state-panel state="error" data-elec="meter-alerts" data-state="error" heading=${u("failed")} hint=${this.error} @action=${()=>void this.load()}></sw-state-panel>`;const t=vs.some(s=>this.problem(s)),e=Object.keys(this.changed()).length>0||this.turned().length>0;return n`<div class="card" data-elec="meter-alerts" data-state="ready"><h3>${u("alertsTitle")}</h3>
      ${$a.map(s=>this.kind(s))}
      <div class="r" role="group" aria-label=${u("timing")} data-alert-kind="common"><sw-icon name="clock" size="20"></sw-icon><div class="who"><b>${u("timing")}</b><small>${u("timingHint")}</small></div><div class="fields">${mi.map(s=>this.field(s))}</div><span class="send"></span></div>
      ${this.saveError?n`<div class="alert err" role="alert" data-save-error>${this.saveError}</div>`:d}
      <div class="foot">${this.messages?n`<a class="btn sm ghost" href="#/system/notifications">${u("whoGets")}</a>`:d}<span class="sp"></span>${this.saved?n`<span class="ok" role="status" data-saved>${u("saved")}</span>`:d}
        <sw-button variant="primary" data-alerts-save ?disabled=${!this.data.editable||t||!e||this.saving} @click=${()=>void this.save()}>${u("save")}</sw-button></div>
      ${this.asked?n`<elec-silent-dialog .meters=${this.asked} .general=${this.data.values.stale_after_minutes} @close=${()=>this.asked=null} @saved=${()=>{this.asked=null,this.loadMeters()}}></elec-silent-dialog>`:d}
    </div>`}};nt.styles=[yt,W`
      :host {
        display: block;
        max-inline-size: 60rem;
      }
      .r {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr) auto auto;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-4);
        padding: var(--sw-s-3) 0;
        border-block-start: 1px solid var(--sw-border);
      }
      .r:first-of-type {
        border-block-start: 0;
      }
      .r > sw-icon {
        color: var(--sw-text-3);
      }
      .who {
        display: grid;
        min-inline-size: 0;
      }
      .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      .fields {
        display: flex;
        flex-wrap: wrap;
        gap: var(--sw-s-2) var(--sw-s-3);
      }
      .fields sw-field {
        inline-size: 9.5rem;
      }
      .send {
        display: inline-flex;
        justify-content: flex-end;
        min-inline-size: 6.5rem;
      }
      .own {
        grid-column: 2 / -1;
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2);
      }
      .foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-3);
        margin-block-start: var(--sw-s-3);
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
      @media (max-width: 767px) {
        .r {
          grid-template-columns: auto minmax(0, 1fr) auto;
        }
        .fields {
          grid-column: 2 / -1;
          grid-row: 2;
        }
        .fields:empty {
          display: none;
        }
        .send {
          grid-column: 3;
          grid-row: 1;
          min-inline-size: 0;
        }
        .foot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
      }
    `,be];$t([c()],nt.prototype,"data",2);$t([c()],nt.prototype,"messages",2);$t([c()],nt.prototype,"phase",2);$t([c()],nt.prototype,"error",2);$t([c()],nt.prototype,"values",2);$t([c()],nt.prototype,"sends",2);$t([c()],nt.prototype,"saving",2);$t([c()],nt.prototype,"saveError",2);$t([c()],nt.prototype,"saved",2);$t([c()],nt.prototype,"access",2);$t([c()],nt.prototype,"meters",2);$t([c()],nt.prototype,"asked",2);$t([c()],nt.prototype,"all",2);nt=$t([L("elec-settings-meter-alerts")],nt);var ol=Object.defineProperty,ll=Object.getOwnPropertyDescriptor,Vt=(t,e,s,i)=>{for(var r=i>1?void 0:i?ll(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&ol(e,s,r),r};const Aa=[{id:"holiday",label:a("חג (כמו שבת)")},{id:"holiday_eve",label:a("ערב חג (כמו שישי)")},{id:"regular",label:a("יום רגיל")}],Ba=t=>Ya[Ka[new Date(`${t}T12:00:00Z`).getUTCDay()]];let Lt=class extends wt{constructor(){super(...arguments),this.st="loading",this.year=Number(Et().slice(0,4)),this.data=null,this.busy=!1,this.error="",this.note="",this.add={date:"",kind:"holiday",name:""},this.addErr=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{this.data=await w().getCalendar(this.year),this.st="ready"}catch(t){this.error=B(t),this.st=Bs(t)?"forbidden":"error"}}setYear(t){this.year=t,this.note="",this.load()}async run(t){if(!this.busy){this.busy=!0,this.error="";try{const e=await t();this.data=e.year===this.year?e:await w().getCalendar(this.year);const s=e.drafts_to_recalculate??0;this.note=s?s===1?a('טיוטה אחת מושפעת מהשינוי. השינוי יופיע אחרי "חישוב מחדש".'):a('{n} טיוטות מושפעות מהשינוי. השינוי יופיע אחרי "חישוב מחדש".',{n:s}):""}catch(e){this.error=B(e)}finally{this.busy=!1}}}setKind(t,e){if(!this.data)return;const s=this.data.revision;this.run(()=>w().setCalendarDay(t.date,e,t.name_he,s))}restore(t){if(!this.data)return;const e=this.data.revision;this.run(()=>w().removeCalendarDay(t.date,e))}addDay(){const t=this.add;if(this.addErr=rt(t.date)?"":a("צריך לבחור תאריך"),this.addErr||!this.data)return;const e=this.data.revision;this.run(async()=>{const s=await w().setCalendarDay(t.date,t.kind,t.name,e);return this.add={date:"",kind:"holiday",name:""},Number(t.date.slice(0,4))!==this.year&&(this.year=Number(t.date.slice(0,4))),s})}render(){const t=j();if(!t.view&&!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-calendar" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-calendar" data-state="loading">${gt(5)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-calendar" data-state="forbidden">${C("forbidden","lock",a("אין הרשאה"))}</div>`;if(this.st==="error"||!this.data)return n`<div class="page" data-elec="settings-calendar" data-state="error">${C("error","warning",a("לא ניתן לטעון את הימים המיוחדים"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;const e=this.data,s=t.manage,i=e.days;return n`<div class="page" data-elec="settings-calendar" data-state="ready">
      ${this.error?z("err",this.error):d}
      ${this.note?z("info",this.note):d}
      <div class="card ${this.phone?"":"flush"}">
        <div class="hd"><b class="h3">${a("ימים מיוחדים")}</b>
          <div class="row" role="group" aria-label=${a("שנה")}><sw-button variant="ghost" size="sm" iconOnly icon="chevronBack" label=${a("השנה הקודמת")} data-year-prev @click=${()=>this.setYear(this.year-1)}></sw-button><b class="num" data-year>${this.year}</b><sw-button variant="ghost" size="sm" iconOnly icon="chevron" label=${a("השנה הבאה")} data-year-next @click=${()=>this.setYear(this.year+1)}></sw-button></div>
          <span class="sp"></span>
          <sw-segmented label=${a("מקור החגים")} value=${e.generator} ?disabled=${!s||this.busy}
        @change=${r=>{const o=r.detail.value;e.generator!==o&&this.run(()=>w().setCalendarGenerator(o,e.revision,this.year))}}
        .options=${[{value:"israel",label:a("חגי ישראל מחושבים"),attrs:{"data-generator":"israel"}},{value:"none",label:a("ימים ידניים בלבד"),attrs:{"data-generator":"none"}}]}></sw-segmented>
        </div>
        ${i.length?this.phone?n`<div class="list" data-calendar>${i.map(r=>n`<div class="li" data-day=${r.date} data-kind=${r.kind} style="flex-wrap:wrap"><div class="grow"><div class="t1">${r.name_he||r.kind_he}</div><div class="t2">${b(N(r.date))} · ${a("יום {weekday}",{weekday:Ba(r.date)})} · ${r.source==="manual"?a("ידני"):a("מחושב")}</div></div>${this.kindCell(r,s)}
                ${s&&r.source==="manual"?n`<sw-button variant="ghost" size="sm" data-restore=${r.date} ?disabled=${this.busy} @click=${()=>this.restore(r)}>${r.generated?a("החזרה לחישוב"):a("הסרה")}</sw-button>`:d}</div>`)}</div>`:n`<sw-table bare static-rows class="t" data-calendar .columns=${this.dayColumns(s)} .rows=${i}
                .rowAttrs=${r=>({"data-day":String(r.date),"data-kind":String(r.kind)})}></sw-table>`:n`<div class="mut" style="padding:0 16px 16px" data-calendar-empty>${a("אין ימים מיוחדים בשנה הזו.")}</div>`}
      </div>
      ${s?n`<div class="card" data-calendar-add><div class="hd"><b class="h3">${a("הוספת יום")}</b></div>
        <div class="form">
          <div class="fld"><label for="cd">${a("תאריך")}</label><input id="cd" type="date" lang=${It()} class="ltr ${this.addErr?"err":""}" data-add-date .value=${this.add.date} @change=${r=>{this.add={...this.add,date:r.target.value},this.addErr=""}} />${this.addErr?n`<div class="msg" role="alert">${this.addErr}</div>`:d}</div>
          <div class="fld"><label for="ck">${a("נחשב")}</label><select id="ck" data-add-kind @change=${r=>this.add={...this.add,kind:r.target.value}}>${Aa.map(r=>n`<option value=${r.id} .selected=${r.id===this.add.kind}>${r.label}</option>`)}</select></div>
          <div class="fld wide"><label for="cn">${a("שם (לא חובה)")}</label><input id="cn" data-add-name maxlength="60" .value=${this.add.name} @input=${r=>this.add={...this.add,name:r.target.value}} /></div>
        </div>
        <div class="row" style="margin-block-start:12px"><sw-button variant="primary" data-add-day ?disabled=${this.busy} @click=${()=>this.addDay()}>${a("הוספה")}</sw-button></div></div>`:d}
      <div class="mut">${e.note_he}</div>
    </div>`}dayColumns(t){return[{key:"date",label:a("תאריך"),render:e=>n`<span class="num">${N(e.date)}</span>`},{key:"weekday",label:a("יום"),render:e=>Ba(e.date)},{key:"name",label:a("שם"),render:e=>n`<b>${e.name_he||(e.generated?.name_he??"")}</b>`},{key:"kind",label:a("נחשב"),render:e=>this.kindCell(e,t)},{key:"source",label:a("מקור"),kind:"status",render:e=>e.source==="manual"?n`<span class="chip" data-tone="warn" data-nodot>${a("ידני")}</span>`:n`<span class="chip" data-nodot>${a("מחושב")}</span>`},{key:"act",label:"",kind:"actions",render:e=>t&&e.source==="manual"?n`<sw-button variant="ghost" size="sm" data-restore=${e.date} ?disabled=${this.busy} @click=${()=>this.restore(e)}>${e.generated?a("החזרה לחישוב"):a("הסרה")}</sw-button>`:d}]}kindCell(t,e){return e?n`<sw-field part="field"><select aria-label=${a("סוג היום {date}",{date:N(t.date)})} data-kind-select=${t.date} ?disabled=${this.busy} @change=${s=>this.setKind(t,s.target.value)}>${Aa.map(s=>n`<option value=${s.id} .selected=${s.id===t.kind}>${s.label}</option>`)}</select></sw-field>`:n`<span>${t.kind_he}</span>`}};Vt([c()],Lt.prototype,"st",2);Vt([c()],Lt.prototype,"year",2);Vt([c()],Lt.prototype,"data",2);Vt([c()],Lt.prototype,"busy",2);Vt([c()],Lt.prototype,"error",2);Vt([c()],Lt.prototype,"note",2);Vt([c()],Lt.prototype,"add",2);Vt([c()],Lt.prototype,"addErr",2);Lt=Vt([L("elec-settings-calendar")],Lt);const dl=864e5,cl=30.44;function hl(t,e,s){if(t==="bill_retention_years"){const i=new Date(s);return i.setHours(0,0,0,0),i.setFullYear(i.getFullYear()-e),i.getTime()}return s-e*(t.endsWith("_months")?cl:1)*dl}function Fa(t,e,s){return Object.entries(e).flatMap(([i,r])=>{if(r>=t[i])return[];const o=hl(i,r,s),l=t.oldest[i];return l===null||l!==void 0&&Date.parse(l)>=o?[]:[{key:i,before:o}]})}const pl=(t,e)=>Object.keys(t.usage).filter(s=>!t.unnamed.includes(s)).reduce((s,i)=>{const r=e[i]??t[i],o=Wa(i,r,t.meter_count);return s+(r<t[i]?o:Math.max(o,t.usage[i]??0))},0),ul=t=>Object.values(t.usage).reduce((e,s)=>e+(s??0),0);var ml=Object.defineProperty,fl=Object.getOwnPropertyDescriptor,Wt=(t,e,s,i)=>{for(var r=i>1?void 0:i?fl(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&ml(e,s,r),r};const vi=[{title:f("מדידות חשמל"),rows:[{key:"measure_detail_days",label:f("מדידות, כל 5 דקות")},{key:"measure_summary_months",label:f("סיכום לכל שעה")}]},{title:f("צריכה"),rows:[{key:"raw_retention_days",label:f("קריאות גולמיות")},{key:"interval_retention_months",label:f("נתוני רבע שעה")}]},{title:f("חשבונות"),rows:[{key:"bill_retention_years",label:f("חיובים וקבצי PDF")},{key:"draft_retention_days",label:f("טיוטות שלא הונפקו")}]}],Me=vi.flatMap(t=>t.rows),vl={ימים:f("ימים"),חודשים:f("חודשים"),שנים:f("שנים")},$l=new Set(["measure_detail_days","measure_summary_months"]);let zt=class extends vt{constructor(){super(...arguments),this.bubbleSkin=new Ut(this),this.data=null,this.phase="loading",this.error="",this.values={},this.saving=!1,this.saveError="",this.saved=!1,this.access=j()}connectedCallback(){super.connectedCallback(),this.stop=Ze(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){this.phase="loading";try{const t=await ar();this.data=t,this.values=Object.fromEntries(Me.map(e=>[e.key,String(t[e.key])])),this.phase="ready"}catch(t){this.error=tt(t),this.phase="error"}}editable(t){return!!this.data?.editable[t.key]}problem(t){const e=(this.values[t.key]??"").trim(),s=this.data?.ranges[t.key]??Zs[t.key],i=Number(e);return e===""||!Number.isInteger(i)||i<s.min||i>s.max?f("הערך חייב להיות בין {min} ל-{max}",{min:s.min,max:s.max}):""}changed(){const t={};if(!this.data)return t;for(const e of Me){const s=Number(this.values[e.key]);this.editable(e)&&!this.problem(e)&&s!==this.data[e.key]&&(t[e.key]=s)}return t}async save(){const t=this.changed();if(!this.data||!Object.keys(t).length||this.saving)return;const e=Fa(this.data,t,Ge());if(!(e.length&&!await ts({heading:f("קיצור התקופה מוחק נתונים"),body:this.goneText(e),confirmLabel:f("קיצור ומחיקה"),danger:!0}))){this.saving=!0,this.saveError="",this.saved=!1;try{this.data=await ir(t),this.values=Object.fromEntries(Me.map(s=>[s.key,String(this.data[s.key])])),this.saved=!0}catch(s){this.saveError=tt(s)}finally{this.saving=!1}}}goneText(t){const e=s=>Me.find(i=>i.key===s)?.label??"";return n`<ul style="margin:0 0 var(--sw-s-2);padding-inline-start:1.2em" data-retention-gone>${t.map(s=>n`<li>${f("{what}: יימחק מה שלפני {date}",{what:e(s.key),date:Ft(new Date(s.before).toISOString())})}</li>`)}</ul>${f("אי אפשר לשחזר אחרי המחיקה.")}`}renderRow(t,e,s){const i={...Zs[t.key],...e.ranges[t.key]},r=this.editable(t)?this.problem(t):"",o=Number(this.values[t.key]),l=!r&&o!==e[t.key];return n`<div class="rowx" data-retention=${t.key}>
          <div class="grow"><div class="t1">${t.label}</div>
            <div class="t2">${f("{min} עד {max}",{min:i.min,max:i.max})} · ${f("בשימוש")} <span class="num" data-usage>${e.usage[t.key]==null?"-":Be(e.usage[t.key])}</span>${l&&t.key!=="draft_retention_days"?n` · ${f("הערכה לערך החדש")} <span class="num" data-estimate>${Be(Wa(t.key,o,e.meter_count))}</span>`:d}</div></div>
          <sw-field class="fld" unit=${vl[i.unit]??i.unit}><input class="ltr ${r?"err":""}" inputmode="numeric" data-retention-input=${t.key} aria-label=${t.label} aria-invalid=${r?"true":"false"} ?disabled=${!this.editable(t)} .value=${this.values[t.key]??""}
            @input=${h=>{this.saved=!1,this.values={...this.values,[t.key]:h.target.value}}} />
            ${r?n`<div class="msg" role="alert" slot="message" data-retention-error=${t.key}>${r}</div>`:d}</sw-field>
          ${s===void 0?d:n`<div class="cut" role="status" data-retention-cut><sw-icon name="warning" size="16"></sw-icon><span>${f("יימחק מה שלפני {date}",{date:Ft(new Date(s).toISOString())})}${$l.has(t.key)?n`. <span data-retention-space>${f("המקום בדיסק לא מתפנה, הוא ישמש לקריאות הבאות")}</span>`:d}</span></div>`}
        </div>`}renderTiles(t,e){const[s,i]=[ul(t),pl(t,e)],r=t.disk_free_bytes!==null&&i-s>t.disk_free_bytes,o=(l,h,m,p=d,v=!1)=>{const[y,_]=Be(m).split(" ");return n`<div class="tile" ?data-warn=${v} data-size=${l}><div class="k">${h}</div><div class="v"><span class="num">${y}</span><span class="u">${_}</span></div>${p===d?d:n`<div class="mut">${p}</div>`}</div>`};return n`<div class="tiles">
      ${o("used",f("בשימוש עכשיו"),s,f("{n} מונים",{n:t.meter_count}))}
      ${o("full",f("כשהתקופות יתמלאו, עד"),i)}
      ${t.disk_free_bytes===null?d:o("free",f("פנוי בדיסק"),t.disk_free_bytes,r?f("לא יספיק לתקופות האלה"):d,r)}
    </div>`}render(){if(!this.access.system&&!this.access.manage)return n`<sw-state-panel state="forbidden" data-elec="retention" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<div data-elec="retention" data-state="loading" aria-busy="true" class="card">${[0,1,2,3].map(()=>n`<div class="row" style="padding:12px 0"><div class="skl" style="inline-size:36%"></div><span class="sp"></span><div class="skl" style="inline-size:20%"></div></div>`)}</div>`;if(this.phase==="error"||!this.data)return n`<div data-elec="retention" data-state="error"><sw-state-panel state="error" heading=${f("לא ניתן לטעון את ההגדרות")} hint=${this.error} actionLabel=${f("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel></div>`;const t=this.data,e=this.changed(),s=Object.keys(e).length>0,i=Me.some(l=>this.editable(l)&&this.problem(l)),r=new Map(Fa(t,e,Ge()).map(l=>[l.key,l.before])),o=t.state_history;return n`<div data-elec="retention" data-state="ready" class="card">
      ${this.renderTiles(t,e)}
      ${vi.map(l=>{const h=l.rows.filter(m=>!t.unnamed.includes(m.key));return h.length?n`<h3>${l.title}</h3><div class="list">${h.map(m=>this.renderRow(m,t,r.get(m.key)))}</div>`:d})}
      ${o?n`<h3>${f("היסטוריה כללית")}</h3><div class="list"><div class="rowx" data-retention-fixed><div class="grow"><div class="t1">${f("היסטוריית המצבים של המונים")}</div>
        <div class="t2">${f("{n} חיישנים",{n:o.sensors})} · ${f("עד")} <span class="num">${Be(o.bytes)}</span> ${f("ל־{t}",{t:f("{n} יום",{n:o.days})})}</div></div><span class="fixed">${f("{t}, קבוע",{t:f("{n} יום",{n:o.days})})}</span></div></div>`:d}
      ${this.saveError?n`<div class="alert err" role="alert" style="margin-block-start:12px" data-save-error>${this.saveError}</div>`:d}
      <div class="foot"><span class="mut" data-retention-kept>${t.split_days?f("נתונים בתוך תקופה של טיוטה פתוחה לא נמחקים, וגם לא רבעי השעה של יום שהתחלק בין שני לקוחות."):f("נתונים בתוך תקופה של טיוטה פתוחה לא נמחקים.")}</span><span class="sp"></span>
        ${this.saved?n`<span class="ok" role="status" data-saved>${f("נשמר")}</span>`:d}
        <sw-button variant="primary" data-retention-save ?disabled=${!s||i||this.saving} @click=${()=>void this.save()}>${f("שמירה")}</sw-button></div>
    </div>`}};zt.styles=[yt,W`
      :host {
        display: block;
        max-inline-size: 870px;
      }
      /* the two times of a kind stand side by side: the whole page, with its button, is in view on a desktop */
      .list {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 21rem), 1fr));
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
        flex: 1 1 160px;
        min-inline-size: 0;
      }
      .rowx .fld {
        flex: 0 0 130px;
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
      .rowx .t2 .num {
        white-space: nowrap;
      }
      .cut {
        flex: 1 1 100%;
        display: flex;
        gap: var(--sw-s-2);
        color: var(--sw-warning-text);
        font-size: var(--sw-fs-sm);
      }
      .cut sw-icon {
        flex: none;
      }
      .tiles {
        grid-template-columns: repeat(auto-fit, minmax(9.5rem, 1fr));
        margin-block-end: var(--sw-s-4);
      }
      h3 {
        font-size: var(--sw-fs-md);
        margin-block: var(--sw-s-4) var(--sw-s-2);
      }
      .fixed {
        flex: 0 0 auto;
        align-self: center;
        color: var(--sw-text-2);
        font-size: var(--sw-fs-sm);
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
        .tile:first-child {
          grid-column: 1 / -1;
        }
      }
    `,be];Wt([c()],zt.prototype,"data",2);Wt([c()],zt.prototype,"phase",2);Wt([c()],zt.prototype,"error",2);Wt([c()],zt.prototype,"values",2);Wt([c()],zt.prototype,"saving",2);Wt([c()],zt.prototype,"saveError",2);Wt([c()],zt.prototype,"saved",2);Wt([c()],zt.prototype,"access",2);zt=Wt([L("elec-settings-retention")],zt);var bl=Object.defineProperty,gl=Object.getOwnPropertyDescriptor,as=(t,e,s,i)=>{for(var r=i>1?void 0:i?gl(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&bl(e,s,r),r};let $e=class extends vt{constructor(){super(...arguments),this.bubbleSkin=new Ut(this),this.data=null,this.note=null,this.saving=!1}connectedCallback(){super.connectedCallback(),qt().sums().then(t=>this.data=t,()=>{})}async choose(t,e){if(!(this.saving||this.data?.values[t]===e)){this.saving=!0,this.note=null;try{this.data=await qt().saveSums({[t]:e}),this.note={text:u("saved"),bad:!1}}catch(s){this.note={text:tt(s),bad:!0}}finally{this.saving=!1}}}render(){const{data:t,note:e}=this;return t?n`<div class="card" data-elec="meter-sums"><div class="head"><h3>${u("sumsTitle")}</h3>${e&&!e.bad?n`<span class="ok" role="status" data-saved>${e.text}</span>`:d}</div>
      ${Object.keys(ma).map(s=>n`<div class="r" data-sums=${s}><span class="who"><span>${u(`sums_${s}`)}</span><small>${u(`sums_${s}Hint`)}</small></span>
        <sw-segmented size="sm" label=${u(`sums_${s}`)} .value=${t.values[s]} .options=${ma[s].map(i=>({value:i,label:u(`sums_${i}`),disabled:!t.editable}))}
          @change=${i=>void this.choose(s,i.detail.value)}></sw-segmented></div>`)}
      ${e?.bad?n`<div class="alert err" role="alert" data-save-error>${e.text}</div>`:d}</div>`:d}};$e.styles=[yt,W`
      .card {
        margin-block-start: var(--sw-s-3);
      }
      .head {
        display: flex;
        align-items: baseline;
        gap: var(--sw-s-3);
      }
      .r {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--sw-s-1) var(--sw-s-4);
        padding-block: var(--sw-s-1);
      }
      .who {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: var(--sw-s-2);
      }
      .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
    `,be];as([c()],$e.prototype,"data",2);as([c()],$e.prototype,"note",2);as([c()],$e.prototype,"saving",2);$e=as([L("elec-settings-meter-sums")],$e);const Re=(t,e)=>t.placed||e.has(t.meter_id),ne=(t,e)=>e.has(t.meter_id)?e.get(t.meter_id)??null:t.parent_id,qa=(t,e)=>t.filter(s=>e.has(s.meter_id)&&(!s.placed||s.parent_id!==ne(s,e))).map(s=>({meter_id:s.meter_id,parent_id:ne(s,e)}));function $i(t,e,s){const i=new Set([s]);for(let r=!0;r;){r=!1;for(const o of t){const l=ne(o,e);l&&i.has(l)&&!i.has(o.meter_id)&&(r=!!i.add(o.meter_id))}}return i}function wl(t,e,s){const i=new Set(s.flatMap(r=>[...$i(t,e,r)]));return t.filter(r=>!i.has(r.meter_id))}function yl(t,e){return new Set(t.flatMap(s=>[ne(s,e),s.suggested_parent_id,s.main?s.meter_id:null].filter(i=>!!i)))}function Is(t,e){const s=t.filter(r=>!Re(r,e)),i=new Set(t.map(r=>r.suggested_parent_id));return new Map(s.flatMap(r=>r.suggested_parent_id?[[r.meter_id,r.suggested_parent_id]]:r.main&&i.has(r.meter_id)?[[r.meter_id,null]]:[]))}const _l=(t,e)=>t.filter(s=>!Re(s,e)&&!!s.suggested_parent_id&&s.suggestion==="only_main");function kl(t,e){let s=new Map(e);for(const[i,r]of Is(t,e))(!r||!$i(t,s,i).has(r))&&(s=new Map(s).set(i,r));return s}function xl(t,e){const s=[],i=new Set(t.map(m=>m.meter_id)),r=new Set,o=new Map;for(const m of t){const p=ne(m,e);p&&i.has(p)&&o.set(p,[...o.get(p)??[],m])}const l=(m,p)=>{if(!r.has(m.meter_id)){r.add(m.meter_id),s.push({item:m,depth:p,placed:Re(m,e)});for(const v of o.get(m.meter_id)??[])l(v,p+1)}},h=t.filter(m=>!i.has(ne(m,e)??""));for(const m of h)(Re(m,e)||o.has(m.meter_id))&&l(m,0);for(const m of t)r.has(m.meter_id)||l(m,0);return s}var El=Object.defineProperty,Ol=Object.getOwnPropertyDescriptor,xt=(t,e,s,i)=>{for(var r=i>1?void 0:i?Ol(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,s,r):l(r))||r);return i&&r&&El(e,s,r),r};const qe="_top",ks=9,xs=12;let ht=class extends vt{constructor(){super(...arguments),this.bubbleSkin=new Ut(this),this.data=null,this.phase="loading",this.error="",this.draft=new Map,this.picked=new Set,this.many=!1,this.only="all",this.q="",this.page=1,this.saving=!1,this.note=null,this.access=j()}connectedCallback(){super.connectedCallback(),this.stop=Ze(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){this.data||(this.phase="loading");try{this.data=await qt().tree(),this.phase="ready"}catch(t){this.phase=ti(t)?"off":"error",this.error=tt(t)}}nameOf(t){return this.data?.items.find(e=>e.meter_id===t)?.name??""}async save(){const{data:t,saving:e}=this;if(!t||e)return;const s=qa(t.items,this.draft);if(s.length){this.saving=!0,this.note=null;try{this.data=await qt().saveTree(t.revision,s),this.draft=new Map,this.picked=new Set,this.note={text:u("saved"),bad:!1}}catch(i){if(i instanceof Tt&&i.status===409)await this.load(),this.note={text:u("treeConflict"),bad:!0};else{const r=i instanceof Tt?i.body.details.meter_ids:void 0;this.note={text:r?.length&&i instanceof Tt&&i.code==="tree_cycle"?u("treeCycle",{names:r.map(o=>this.nameOf(o)).join(", ")}):tt(i),bad:!0}}}finally{this.saving=!1}}}feed(t,e){const s=new Map(this.draft);for(const i of t)s.set(i,e===qe?null:e);this.draft=s,this.note=null}take(t,e,s){const i=s.currentTarget.closest(".r");this.feed([t],e??qe),this.updateComplete.then(()=>rr(i?.querySelector("sw-dropdown")?.shadowRoot?.querySelector("button")))}async takeOffers(){const t=this.data?.items??[],e=_l(t,this.draft),s=e[0]?.suggested_parent_id;if(s){const[i,r]=[e.length,this.nameOf(s)],o=e.slice(0,xs).map(h=>h.name).join(", "),l=[u("weakWhy",{name:r}),i>xs?u("weakMore",{names:o,n:i-xs}):o,...Is(t,this.draft).get(s)===null?[u("weakTop",{name:r})]:[]].join(`

`);if(!await ts({heading:i===1?u("weakOne",{name:r}):u("weakN",{n:i,name:r}),body:l,confirmLabel:u("weakYes")}))return}this.draft=kl(t,this.draft),this.note=null}pick(t,e){const s=new Set(this.picked);e?s.add(t):s.delete(t),this.picked=s}options(t,e){const s=this.data?.items??[],i=yl(s,this.draft),r=wl(s,this.draft,t),o=l=>h=>({id:h.meter_id,label:h.name,group:l});return[{id:qe,label:u("fromOutside")},...r.filter(l=>i.has(l.meter_id)).map(o(u("boards"))),...e?r.filter(l=>!i.has(l.meter_id)).map(o(u("otherMeters"))):[]]}row({item:t,depth:e,placed:s},i,r){const o=t.meter_id,l=i.get(o),h=ne(t,this.draft),m=[t.place?.floor_name,t.status==="paused"?u("paused"):null].filter(Boolean).join(", "),p=u("feederOf",{name:t.name}),v=l===void 0?"":u("offer",{name:l?this.nameOf(l):u("fromOutside")});return n`<div class="r" data-tree-row=${o} ?data-changed=${this.draft.has(o)}>
      <label class="who" style="--d:${this.q?0:Math.min(e,5)}">${r&&this.many?n`<sw-toggle size="sm" labelHidden in-label label=${t.name} data-tree-pick .checked=${this.picked.has(o)} @change=${y=>this.pick(o,Ha(y))}></sw-toggle>`:d}<b title=${t.name}>${t.name}</b>${m?n`<small>${m}</small>`:d}</label>
      ${l===void 0||!r?n`<span class="gapcell"></span>`:n`<button class="btn sm sug" type="button" data-tree-offer title=${`${u("takeOffer")}: ${l?this.nameOf(l):u("fromOutside")}${t.suggestion?` (${u(`sg_${t.suggestion}`)})`:""}`} aria-label=${`${t.name}: ${v}`} @click=${y=>this.take(o,l,y)}>${v}</button>`}
      ${r?n`<sw-dropdown block label=${p} placeholder=${u("notChosen")} .items=${this.options([o],!1)} .value=${s?h??qe:""} @change=${y=>this.feed([o],y.detail.id)}></sw-dropdown>`:n`<span>${s?h?this.nameOf(h):u("fromOutside"):u("notChosen")}</span>`}
    </div>`}render(){if(!this.access.manage)return n`<sw-state-panel state="forbidden" data-elec="meter-tree" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<sw-state-panel state="loading" data-elec="meter-tree" data-state="loading"></sw-state-panel>`;if(this.phase==="off")return n`<sw-state-panel state="empty" icon="route" data-elec="meter-tree" data-state="off" heading=${u("off")} hint=${u("offSettings")}></sw-state-panel>`;const{data:t}=this;if(this.phase==="error"||!t)return n`<sw-state-panel state="error" data-elec="meter-tree" data-state="error" heading=${u("failed")} hint=${this.error} @action=${()=>void this.load()}></sw-state-panel>`;if(!t.items.length)return n`<sw-state-panel state="empty" icon="bolt" data-elec="meter-tree" data-state="empty" heading=${u("noMeters")} hint=${u("noMetersHint")} actionLabel=${u("toMeters")} @action=${()=>window.location.hash="#/infra/electricity/meters"}></sw-state-panel>`;const{draft:e,q:s}=this,i=t.editable,r=Is(t.items,e),o=t.items.filter(x=>!Re(x,e)).length,l=xl(t.items,e).filter(x=>(this.only==="all"||!x.placed)&&(!s||mn([x.item.name,x.item.place?.floor_name??null,x.item.place?.unit_label??null],s))),h=Math.max(1,Math.ceil(l.length/ks)),m=Math.min(this.page,h),p=l.slice((m-1)*ks,m*ks),v=qa(t.items,e).length,y=[...this.picked],_=p.findIndex(x=>!x.placed);return n`<div class="card" data-elec="meter-tree" data-state="ready">
      <div class="top"><h3>${u("treeTitle")}</h3><span class="mut" data-tree-left>${o?o===1?u("leftOne"):u("leftN",{n:o}):u("allPlaced")}</span><span class="sp"></span>
        ${i&&!this.many?n`<sw-button variant="ghost" size="sm" data-tree-many @click=${()=>this.many=!0}>${u("pickMany")}</sw-button>`:d}
        ${r.size&&i?n`<sw-button variant="primary" size="sm" data-tree-take-all @click=${()=>void this.takeOffers()}>${u("takeAll",{n:r.size})}</sw-button>`:d}</div>
      <div class="top"><input type="search" placeholder=${u("search")} aria-label=${u("search")} .value=${s} @input=${x=>{this.q=x.target.value,this.page=1}} />
        <sw-segmented size="sm" label=${u("treeTitle")} .value=${this.only} .options=${[{value:"all",label:`${u("all")} (${t.items.length})`},{value:"left",label:`${u("notPlacedShort")} (${o})`}]}
          @change=${x=>{this.only=x.detail.value,this.page=1}}></sw-segmented></div>
      <div class="rows">${p.length?p.map((x,g)=>n`${g===_&&this.only==="all"&&!s?n`<div class="left">${u("notPlacedYet")}</div>`:d}${this.row(x,r,i)}`):n`<sw-state-panel compact state="empty" icon="check" heading=${u(s?"nothingFound":"allPlaced")}></sw-state-panel>`}</div>
      ${this.note?.bad?n`<div class="alert err" role="alert" data-save-error style="margin-block-start:var(--sw-s-3)">${this.note.text}</div>`:d}
      <div class="foot" ?data-tree-bulk=${this.many}>${this.many?n`<b>${y.length?y.length===1?u("pickedOne"):u("pickedN",{n:y.length}):u("pickSome")}</b>${y.length?n`<span>${u("fedBy")}</span>
            <sw-dropdown label=${u("fedBy")} placeholder=${u("notChosen")} .items=${this.options(y,!0)} .value=${""} @change=${x=>{this.feed(y,x.detail.id),this.picked=new Set}}></sw-dropdown>`:d}`:n`${v?n`<span class="mut" data-tree-changes>${v===1?u("changesOne"):u("changesN",{n:v})}</span>`:d}${this.note&&!this.note.bad?n`<span class="ok" role="status" data-saved>${this.note.text}</span>`:d}`}
        ${h>1?n`<sw-pager .page=${m} .pages=${h} @page-change=${x=>this.page=x.detail.page}></sw-pager>`:n`<span class="sp"></span>`}
        ${this.many?n`<sw-button data-tree-many-done @click=${()=>{this.many=!1,this.picked=new Set}}>${u("pickDone")}</sw-button>`:i?n`${v?n`<sw-button variant="ghost" ?disabled=${this.saving} @click=${()=>{this.draft=new Map,this.note=null}}>${u("undo")}</sw-button>`:d}
          <sw-button variant="primary" data-tree-save ?disabled=${!v||this.saving} @click=${()=>void this.save()}>${u("save")}</sw-button>`:d}</div>
    </div><elec-settings-meter-sums></elec-settings-meter-sums>`}};ht.styles=[yt,W`
      :host {
        display: block;
        max-inline-size: 60rem;
      }
      .top,
      .foot {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--sw-s-2) var(--sw-s-3);
      }
      .top {
        margin-block-end: var(--sw-s-3);
      }
      .top input {
        flex: 1 1 12rem;
        min-inline-size: 0;
      }
      .rows {
        display: grid;
      }
      .r {
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto minmax(12rem, 17rem);
        align-items: center;
        gap: var(--sw-s-3);
        min-block-size: 2.5rem;
        padding: var(--sw-s-1) var(--sw-s-2);
        border-block-start: 1px solid var(--sw-border);
      }
      .r[data-changed] {
        background: var(--sw-accent-soft);
      }
      .who {
        display: flex;
        align-items: center;
        gap: var(--sw-s-2);
        min-inline-size: 0;
      }
      .who b,
      .who small {
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .who sw-toggle {
        flex: none;
      }
      .who b {
        /* the branch of the tree: a step per level, so who is under whom is read down the page */
        margin-inline-start: calc(var(--d) * 1.4rem);
        font-weight: var(--sw-fw-semibold);
        color: var(--sw-heading);
      }
      .who small {
        color: var(--sw-text-3);
        font-size: var(--sw-fs-xs);
      }
      .r sw-dropdown {
        inline-size: 100%;
      }
      .sug {
        max-inline-size: 14rem;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .left {
        padding: var(--sw-s-4) var(--sw-s-2) var(--sw-s-2);
        color: var(--sw-warning-text);
        font-weight: var(--sw-fw-semibold);
        font-size: var(--sw-fs-sm);
      }
      .foot {
        margin-block-start: var(--sw-s-3);
      }
      .ok {
        color: var(--sw-success-text, var(--sw-live-text));
        font-size: var(--sw-fs-sm);
      }
      sw-pager {
        margin-inline: auto;
      }
      @media (max-width: 767px) {
        .r {
          grid-template-columns: minmax(0, 1fr);
          padding-block: var(--sw-s-2);
        }
        .gapcell:empty {
          display: none;
        }
        .foot {
          position: sticky;
          inset-block-end: var(--sw-s-2);
          z-index: 3;
          padding: var(--sw-s-2);
          border: 1px solid var(--sw-border-strong);
          border-radius: var(--sw-r-lg);
          background: var(--sw-surface-solid);
          box-shadow: var(--sw-shadow-3);
        }
      }
    `,be];xt([c()],ht.prototype,"data",2);xt([c()],ht.prototype,"phase",2);xt([c()],ht.prototype,"error",2);xt([c()],ht.prototype,"draft",2);xt([c()],ht.prototype,"picked",2);xt([c()],ht.prototype,"many",2);xt([c()],ht.prototype,"only",2);xt([c()],ht.prototype,"q",2);xt([c()],ht.prototype,"page",2);xt([c()],ht.prototype,"saving",2);xt([c()],ht.prototype,"note",2);xt([c()],ht.prototype,"access",2);ht=xt([L("elec-settings-meter-tree")],ht);export{Ge as $,kd as A,Ie as B,_d as C,Qo as D,ui as E,Od as F,tl as G,wd as H,Ko as I,gd as J,bd as K,Ld as L,yd as M,Nd as N,ys as O,Sd as P,ze as Q,zd as R,Ds as S,Ho as T,Cd as U,Xo as V,Xe as W,Je as X,jd as Y,Id as Z,Md as _,td as a,Jo as a0,xd as a1,Rd as a2,Y as a3,Td as a4,Dd as a5,Pd as a6,Ed as a7,ed as b,cd as c,Zl as d,nd as e,dd as f,rd as g,hd as h,sd as i,pd as j,Ts as k,go as l,ad as m,id as n,ld as o,zo as p,$d as q,ud as r,Ql as s,fd as t,ue as u,vd as v,md as w,od as x,li as y,u as z};
