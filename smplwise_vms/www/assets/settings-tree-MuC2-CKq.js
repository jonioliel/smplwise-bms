const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./index-FTIMe59U.css"])))=>i.map(i=>d[i]);
import{am as bi,o as c,q as A,ic as a,b as n,eT as F,A as d,n as X,E as y,a as Nt,K as Qt,c as St,eR as Ct,av as D,D$ as gi,E0 as Xs,z as tt,lK as js,E1 as cs,bh as As,ex as wi,dx as yi,z4 as N,O as Ls,J as ae,bl as Ot,jy as _i,BL as ki,bg as xi,fH as Ei,by as Ra,bu as ja,E2 as Aa,E3 as Mi,r7 as Oi,E4 as Si,E5 as Ci,E6 as Pi,E7 as zi,E8 as Ni,E9 as Ti,Ea as Di,id as Zs,lM as Ne,eb as g,eV as as,Eb as Ii,lL as Ri,na as ji,y_ as Ai,Ec as Li,Ed as Bi,y$ as Fi,bv as qi,bn as Qs,bj as Hi,bi as Ui,bk as Vi,Q as Wi,Ee as Ki,Ef as Js,Eg as Gi,Eh as Yi,as as Xi}from"./index-BaZ-K5CK.js";import{E as vt,s as b,u as Bs,v as Fs,e as w,x as ne,y as Es,z as ie,A as hs,B as P,C as _t,D as yt,F as se,G as at,H as L,I as Ye,J as jt,K as z,L as ps,g as La,N as O,h as Ba,O as qs,P as C,T as Zi,Q as Qi,R as oe,S as Ji,U as Fa,V as J,W as ta,X as ea,Y as Ms,Z as Os,_ as tr,$ as er,a0 as sr,f as it,a1 as ar,a2 as ir,a3 as ve,a4 as rr,a5 as nr,a6 as Y,a7 as sa,a8 as It,a9 as Ss,aa,ab as or,ac as lr,ad as dr,ae as cr,af as hr,ag as pr,ah as qa,ai as Ha,aj as ur,ak as us,al as mr,i as ia,w as fr,j as vr,k as $r,l as ra,n as br,o as gr,am as wr,an as Ke,ao as He,ap as yr,aq as _r,ar as kr,as as na,at as oa,au as Ua,av as Va,aw as Hs,ax as la,ay as xr,c as $e,az as Te,aA as re,a as me,m as Er,M as Mr,d as Wa,aB as Or,p as Sr,q as Cr,r as Pr,t as zr,b as da,aC as ms}from"./meters-page-base-BjQtQ5JO.js";import"./sw-table-Cs0ZWY0I.js";import{e as Tt}from"./styles-0DxOXiVX.js";import{c as Re}from"./day-key-CpLUamnv.js";import{c as Nr}from"./confirm-dialog-DCEZ-TdM.js";import{_ as Us}from"./sw-logo-art-PLtEZJxU.js";import"./sw-place-tree-C7VeH8eY.js";import{b as is}from"./bubble-chrome-aDJzch-z.js";import{FIXTURE_NOW as Tr}from"./fixtures-rIShTeHU.js";import"./sw-pager-DvlVGewz.js";const Kt="/infra/electricity",Dr="/system/infra",qt=t=>`#${t}`,B={accounts:()=>`${Kt}/accounts`,accountNew:()=>`${Kt}/accounts/new`,account:(t,e="")=>`${Kt}/accounts/${t}${e?`/${e}`:""}`,bills:()=>`${Kt}/bills`,bill:t=>`${Kt}/bills/${t}`,customers:()=>`${Kt}/customers`,customer:t=>`${Kt}/customers/${t}`,meter:(t,e="",s="")=>`${Kt}/control?${new URLSearchParams({meter:t,...e?{from:e}:{},...s?{part:s}:{}}).toString()}`,settings:t=>`${Dr}/${t}`},I={accounts:()=>qt(B.accounts()),accountNew:()=>qt(B.accountNew()),account:(t,e="")=>qt(B.account(t,e)),bills:()=>qt(B.bills()),bill:t=>qt(B.bill(t)),customers:()=>qt(B.customers()),customer:t=>qt(B.customer(t)),meter:(t,e="",s="")=>qt(B.meter(t,e,s)),settings:t=>qt(B.settings(t))},kt=t=>bi(t);var Ir=Object.defineProperty,Rr=Object.getOwnPropertyDescriptor,ge=(t,e,s,r)=>{for(var i=r>1?void 0:r?Rr(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Ir(e,s,i),i};const ca="sw.elec.accounts.view";let le=class extends vt{constructor(){super(...arguments),this.st="loading",this.rows=[],this.q="",this.view="table",this.narrow=!1,this.onNarrow=()=>this.narrow=!!this.narrowMq?.matches,this.status=t=>t.stale?n`<span class="chip c-warn">${a("מונה לא מדווח")}</span>`:n`<span class="chip c-ok">${a("תקין")}</span>`,this.last=t=>{const e=t.account.last_bill;return e?n`${e.number?b(e.number):a("טיוטה")} ${Bs(e.state)}`:n`<span class="mut">-</span>`},this.statusCell=t=>t.stale?n`<span class="chip" data-tone="warn">${a("מונה לא מדווח")}</span>`:n`<span class="chip" data-tone="ok">${a("תקין")}</span>`,this.lastCell=t=>{const e=t.account.last_bill;return e?n`${e.number?b(e.number):a("טיוטה")} ${Fs(e.state)}`:n`<span class="mut">-</span>`}}connectedCallback(){super.connectedCallback(),this.narrowMq=globalThis.matchMedia?.("(max-width: 1100px)"),this.narrowMq?.addEventListener("change",this.onNarrow),this.onNarrow();try{this.view=localStorage.getItem(ca)==="cards"?"cards":"table"}catch{}this.load()}disconnectedCallback(){this.narrowMq?.removeEventListener("change",this.onNarrow),super.disconnectedCallback()}async load(){this.st="loading";try{this.rows=await w().listAccounts(),this.st=this.rows.length?"ready":"empty"}catch{this.st="error"}}setView(t){this.view=t;try{localStorage.setItem(ca,t)}catch{}}columns(t){const e=[{key:"name",label:a("חשבון"),render:s=>n`<a class="t1" href=${I.account(s.account.id)} @click=${r=>r.stopPropagation()}>${s.account.name}</a>`},{key:"customer",label:a("לקוח"),render:s=>ne(s.account)},...this.narrow?[]:[{key:"formula",label:a("נוסחה"),kind:["muted","truncate"],render:s=>s.account.formula.sentence_he,cellTitle:s=>s.account.formula.sentence_he}],{key:"period",label:a("תקופה"),render:s=>Es(s.account.period_months,s.account.period_anchor_day,s.account.period_anchor_month)},{key:"kwh",label:a("צריכה בתקופה"),kind:"num",render:s=>ie(s.kwh)}];return t&&e.push({key:"amount",label:a("סכום עד כה"),kind:"num",render:s=>s.amount!==void 0?hs(s.amount):""},{key:"last",label:a("חיוב אחרון"),kind:"status",render:s=>this.lastCell(s)}),e.push({key:"state",label:a("מצב"),kind:"status",render:s=>this.statusCell(s)}),e}render(){const t=F(),e=t.bills;if(!t.view)return n`<div class="page" data-elec="accounts" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לצפות בחשבונות"))}</div>`;const s=this.q.trim(),r=this.rows.filter(l=>!s||l.account.name.includes(s)||!!l.account.customer?.name.includes(s)),i=n`<div class="row">
      <input type="search" data-search aria-label=${a("חיפוש חשבון או לקוח")} placeholder=${a("חיפוש חשבון או לקוח")} .value=${this.q} @input=${l=>this.q=l.target.value} />
      ${this.phone?d:n`<sw-segmented label=${a("תצוגה")} value=${this.view} @change=${l=>this.setView(l.detail.value)}
        .options=${[{value:"cards",label:a("כרטיסים"),attrs:{"data-view":"cards"}},{value:"table",label:a("טבלה"),attrs:{"data-view":"table"}}]}></sw-segmented>`}
      <span class="sp"></span>
      ${t.manage?n`<a class="btn pri ${this.phone?"sm":""}" data-new-account href=${I.accountNew()}>${a("+ חשבון חדש")}</a>`:d}
    </div>`;let o;return this.st==="loading"?o=_t(6):this.st==="error"?o=P("error","warning",a("לא ניתן לטעון את החשבונות"),{label:a("נסה שוב"),run:()=>void this.load()}):this.st==="empty"?o=P("empty","bolt",a("אין חשבונות עדיין"),t.manage?{label:a("+ חשבון חדש"),primary:!0,run:()=>kt(B.accountNew())}:void 0):r.length?this.phone?o=n`<div class="list" data-elec-list>${r.map(l=>n`<a class="li" href=${I.account(l.account.id)} data-account-row=${l.account.id}>
        <div class="grow"><div class="t1">${l.account.name}</div><div class="t2">${ne(l.account)} · ${b(ie(l.kwh))} ${a("קוט״ש")}${e&&l.amount!==void 0?n` · ${b(hs(l.amount))}`:d}</div></div>${this.status(l)}</a>`)}</div>`:this.view==="cards"?o=n`<div class="grid-cards" data-elec-list>${r.map(l=>n`<div class="card" data-account-row=${l.account.id}>
        <div class="row"><a class="rowlink h3" href=${I.account(l.account.id)}>${l.account.name}</a><span class="sp"></span>${this.status(l)}</div>
        <div class="mut">${ne(l.account)} · ${Es(l.account.period_months,l.account.period_anchor_day,l.account.period_anchor_month)}</div>
        <div class="row" style="margin-block-start:10px;align-items:baseline"><span class="big">${b(ie(l.kwh))}</span><span class="mut">${a("קוט״ש בתקופה")}</span><span class="sp"></span>${e&&l.amount!==void 0?n`<b class="big amt">${b(hs(l.amount))}</b>`:d}</div>
        ${e?n`<div class="mut" style="margin-block-start:6px">${a("חיוב אחרון:")} ${this.last(l)}</div>`:d}</div>`)}</div>`:o=n`<sw-table class="t card flush" data-elec-list no-focus-rows .columns=${this.columns(e)} .rows=${r}
        .rowAttrs=${l=>({"data-account-row":l.account.id})}
        @row-select=${l=>kt(B.account(l.detail.row.account.id))}></sw-table>`:o=P("empty","search",a("לא נמצאו חשבונות")),n`<div class="page" data-elec="accounts" data-state=${this.st==="ready"&&!r.length?"empty":this.st}>
      ${this.st==="ready"||this.st==="empty"||this.st==="loading"?i:d}
      ${o}
    </div>`}};ge([c()],le.prototype,"st",2);ge([c()],le.prototype,"rows",2);ge([c()],le.prototype,"q",2);ge([c()],le.prototype,"view",2);ge([c()],le.prototype,"narrow",2);le=ge([A("elec-accounts-list")],le);var jr=Object.defineProperty,Ar=Object.getOwnPropertyDescriptor,Bt=(t,e,s,r)=>{for(var i=r>1?void 0:r?Ar(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&jr(e,s,i),i};let xt=class extends Nt{constructor(){super(...arguments),this.account=null,this.open=!1,this.choice="last",this.from="",this.to="",this.busy=!1,this.error="",this.errorBill="",this.existing=[],this.skin=new Qt(this)}willUpdate(t){if(t.has("open")&&this.open&&this.account){this.choice="last",this.error="",this.errorBill="";const e=this.periods();this.from=e.last.from,this.to=e.last.to,w().listBills({account_id:this.account.id}).then(s=>this.existing=s.items).catch(()=>this.existing=[])}}periods(){const t=this.account,e=yt(),s=se(e,t.period_months,t.period_anchor_day,t.period_anchor_month),r=Re(s.from,-1);return{last:{from:se(r,t.period_months,t.period_anchor_day,t.period_anchor_month).from,to:r},current:{from:s.from,to:e}}}range(){const t=this.periods();return this.choice==="last"?t.last:this.choice==="current"?t.current:{from:this.from,to:this.to}}rangeError(){return this.choice!=="range"?"":!at(this.from)||!at(this.to)?a("צריך לבחור תאריך התחלה ותאריך סיום"):this.to<this.from?a("תאריך הסיום חייב להיות אחרי תאריך ההתחלה"):""}overlap(){const t=this.range();return this.existing.find(e=>e.state!=="void"&&e.state!=="draft"&&!(t.to<e.period.from||t.from>e.period.to))}close(){this.open=!1,this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}async create(){if(!this.account||this.busy)return;this.busy=!0,this.error="",this.errorBill="";const t=this.range(),e=this.choice==="last"?{kind:"last"}:{kind:"range",from:t.from,to:t.to};try{const s=await w().createBill(this.account.id,e);this.close(),kt(B.bill(s.id))}catch(s){this.error=L(s),s instanceof St&&(Ye(s)==="period_overlap"||Ye(s)==="draft_exists")&&(this.errorBill=String(s.body.details?.bill_id??""))}finally{this.busy=!1}}render(){const t=this.account;if(!t)return d;const e=this.periods(),s=this.overlap(),r=this.rangeError(),i=(o,l,h)=>n`<label class="li ${this.choice===o?"sel":""}"><input type="radio" name="period" data-period=${o} .checked=${this.choice===o} @change=${()=>{this.choice=o,this.error=""}} /><span class="ind"></span>
      <div class="grow"><div class="t1">${l}</div>${h?n`<div class="t2">${h}</div>`:d}</div></label>`;return n`<elec-dialog heading=${a("הפקת חיוב")} ?open=${this.open} data-bill-create @close=${()=>this.close()}>
      <div class="mut">${t.name}</div>
      <div class="list" role="radiogroup" aria-label=${a("תקופה")}>
        ${i("last",a("התקופה האחרונה"),b(jt(e.last.from,e.last.to)))}
        ${i("current",a("התקופה הנוכחית עד היום"),b(jt(e.current.from,e.current.to)))}
        ${i("range",a("טווח אחר"),d)}
      </div>
      ${this.choice==="range"?n`<div class="form">
            <div class="fld"><label for="bf">${a("מתאריך")}</label><input id="bf" type="date" lang=${Ct()} name="from" data-range-from .value=${this.from} @change=${o=>this.from=o.target.value} /></div>
            <div class="fld"><label for="bt">${a("עד תאריך")}</label><input id="bt" type="date" lang=${Ct()} name="to" data-range-to .value=${this.to} @change=${o=>this.to=o.target.value} /></div>
          </div>`:d}
      ${r?z("err",r):d}
      ${s?z("err",n`${a("כבר קיים חיוב")} ${b(s.number??"")} ${a("לתקופה הזו. אפשר")} <a class="lnk" href=${I.bill(s.id)}>${a("לתקן אותו")}</a> ${a("במקום ליצור חדש.")}`):d}
      ${this.error&&!s?z("err",n`${this.error}${this.errorBill?n` <a class="lnk" href=${I.bill(this.errorBill)}>${a("לפתיחת החיוב")}</a>`:d}`):d}
      <sw-button variant="primary" slot="actions" data-create ?disabled=${this.busy||!!s||!!r} @click=${()=>void this.create()}>${a("יצירת טיוטה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.close()}>${a("ביטול")}</sw-button>
    </elec-dialog>`}};xt.styles=[Tt,X`:host { display: contents; }`];Bt([y({attribute:!1})],xt.prototype,"account",2);Bt([y({type:Boolean,reflect:!0})],xt.prototype,"open",2);Bt([c()],xt.prototype,"choice",2);Bt([c()],xt.prototype,"from",2);Bt([c()],xt.prototype,"to",2);Bt([c()],xt.prototype,"busy",2);Bt([c()],xt.prototype,"error",2);Bt([c()],xt.prototype,"errorBill",2);Bt([c()],xt.prototype,"existing",2);xt=Bt([A("elec-bill-create")],xt);function Ka(t){if(!t)return[];const e=[],s=t.same_period_last_year,r=!!s&&t.previous.some(i=>i.from===s.from&&i.to===s.to&&i.kwh!==null);s&&s.kwh!==null&&!r&&e.push({key:"ly",label:ps(s.to),title:a("אותה תקופה אשתקד, {range}",{range:jt(s.from,s.to)}),kwh:Number(s.kwh),kind:"ly",partial:s.status==="partial"});for(const i of t.previous.slice(-12))e.push({key:`p${i.to}`,label:ps(i.to),title:jt(i.from,i.to),kwh:i.kwh===null?null:Number(i.kwh),kind:"prev",partial:i.status==="partial",lyMark:!!s&&i.from===s.from&&i.to===s.to});return t.current&&e.push({key:"cur",label:ps(t.current.to),title:a("התקופה הנוכחית, {range}",{range:jt(t.current.from,t.current.to)}),kwh:Number(t.current.kwh),kind:"cur",partial:!1}),e}const Lr=24;function Br(t,e,s,r,i=4){const o=Math.min(i,s/2,r);return`M${t},${e+r} V${e+o} Q${t},${e} ${t+o},${e} H${t+s-o} Q${t+s},${e} ${t+s},${e+o} V${e+r} Z`}function Fr(t){const e=new Set;let s=null;for(const r of t)r.kwh!==null&&((r.kind==="cur"||r.kind==="ly"||r.lyMark)&&e.add(r.key),(!s||r.kwh>s.kwh)&&(s=r));return s&&e.add(s.key),e}const Vs=t=>Ka(t).some(e=>e.kind!=="cur"&&e.kwh!==null);var qr=Object.defineProperty,Hr=Object.getOwnPropertyDescriptor,Jt=(t,e,s,r)=>{for(var i=r>1?void 0:r?Hr(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&qr(e,s,i),i};let At=class extends Nt{constructor(){super(...arguments),this.series=null,this.table="sr",this.print=!1,this.height=200,this.w=640,this.showTable=!1,this.hot=null}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(t=>{const e=Math.round(t[0].contentRect.width);e>120&&Math.abs(e-this.w)>2&&(this.w=e)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect()}render(){const t=Ka(this.series);if(!Vs(this.series))return d;const e=this.w,s=this.height,r=12,i=18,o=22,l=t.length,h=(e-r*2)/l,u=t.map(x=>x.kwh??0),p=Math.max(...u,1)*1.12,f=Math.min(h*.68,Lr),$=x=>x/p*(s-i-o),_=s-o,k=La(),ut=x=>Ba(x,h,e,r,k),W=x=>ut(x)+(h-f)/2,Vt=h<30?2:1,q=Fr(t),K=h>=30,Wt=t.find(x=>x.kind==="cur"),G=t.find(x=>x.kind==="ly"||x.lyMark),he=G&&G.kwh!==null?_-$(G.kwh):null,Ee=t.some(x=>x.partial),os=a("צריכה לפי תקופה: {list}",{list:t.filter(x=>x.kwh!==null).map(x=>`${x.label} ${O(x.kwh)} ${a("קוט״ש")}`).join(", ")}),Me=this.hot===null?-1:t.findIndex(x=>x.key===this.hot),Ft=Me>=0?t[Me]:null;return n`
      <svg viewBox="0 0 ${e} ${s}" role="img" aria-label=${os} data-elec-chart @pointerleave=${()=>this.hot=null}>
        <defs>
          <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="var(--c-bar2)"></rect><rect width="2.5" height="6" fill="var(--c-bar)" opacity="0.55"></rect></pattern>
        </defs>
        <line class="grid" x1=${r} x2=${e-r} y1=${_} y2=${_}></line>
        ${he!==null&&Wt?D`<line class="lyline" x1=${r} x2=${e-r} y1=${he} y2=${he}></line>`:d}
        ${t.map((x,Mt)=>{const Oe=W(Mt),v=Oe+f/2,E=x.kind==="ly"?a("אשתקד"):x.label,H=Mt%Vt===0||x.kind!=="prev"?D`<text x=${v} y=${s-6} text-anchor="middle">${E}</text>`:d,Fe=this.hot===x.key,Gs=D`<rect class="hit" x=${ut(Mt)} y=${i-10} width=${h} height=${s-i+10-o+4}></rect>`,qe=()=>this.hot=x.key,Ys=()=>{this.hot===x.key&&(this.hot=null)};if(x.kwh===null)return D`<g class=${Fe?"band hot":"band"} data-bar="gap" tabindex="0" aria-label=${`${x.title}: ${a("אין נתונים")}`} @pointerenter=${qe} @focus=${qe} @blur=${Ys}>
              ${Gs}<line class="gap" x1=${v-5} x2=${v+5} y1=${_-4} y2=${_-4}></line>${H}</g>`;const ls=Math.max(2,$(x.kwh)),ds=_-ls,fi=x.lyMark?D`<rect class="ly" x=${Oe-2} y=${ds-2} width=${f+4} height=${ls+2} rx="4"></rect>`:d,vi=x.kind==="cur"?"bar":x.kind==="ly"?"ly":x.partial?"part":"bar2",$i=K&&q.has(x.key)?D`<text class="v" x=${v} y=${ds-5} text-anchor="middle">${O(x.kwh).replace(/\.00$/,"")}</text>`:d;return D`<g class=${Fe?"band hot":"band"} data-bar=${x.kind} tabindex="0" aria-label=${`${x.title}: ${O(x.kwh)} ${a("קוט״ש")}${x.partial?` (${a("נתונים חלקיים")})`:""}`} @pointerenter=${qe} @focus=${qe} @blur=${Ys}>
            ${Gs}<path class=${vi} d=${Br(Oe,ds,f,ls)}></path>
            ${fi}${$i}${H}</g>`})}
      </svg>
      ${Ft?n`<div class="tip" role="tooltip" data-chart-tip style=${`left:${(W(Me)+f/2)/e*100}%; inset-block-start:${(Ft.kwh===null?_-8:_-Math.max(2,$(Ft.kwh)))/s*100}%`}>
            <b>${Ft.kwh===null?a("אין נתונים"):`${O(Ft.kwh)} ${a("קוט״ש")}`}</b><small>${Ft.title}${Ft.partial?` · ${a("נתונים חלקיים")}`:""}</small>
          </div>`:d}
      <div class="legend">
        ${Wt?n`<span><i class="l-cur"></i>${a("התקופה הנוכחית")}</span>`:d}
        <span><i class="l-prev"></i>${a("תקופות קודמות")}</span>
        ${G?n`<span><i class="l-ly"></i>${a("אותה תקופה אשתקד")}</span>`:d}
        ${Ee?n`<span><i class="l-part"></i>${a("נתונים חלקיים")}</span>`:d}
      </div>
      ${this.renderTable(t)}
    `}renderTable(t){const e=n`<div class=${this.table==="sr"?"sr":"tw"}><table data-elec-chart-table>
      <thead><tr>${t.map(s=>n`<th scope="col" title=${s.title}>${s.kind==="ly"?a("אשתקד"):s.label}</th>`)}</tr></thead>
      <tbody><tr>${t.map(s=>n`<td>${s.kwh===null?"-":O(s.kwh)}</td>`)}</tr></tbody>
    </table></div>`;return this.table==="details"?n`<button type="button" class="tgl" data-chart-table-toggle aria-expanded=${this.showTable} @click=${()=>this.showTable=!this.showTable}>${this.showTable?a("הסתרת טבלת מספרים"):a("טבלת מספרים")}</button>${this.showTable?e:d}`:e}};At.styles=X`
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
  `;Jt([y({attribute:!1})],At.prototype,"series",2);Jt([y()],At.prototype,"table",2);Jt([y({type:Boolean,reflect:!0})],At.prototype,"print",2);Jt([y({type:Number})],At.prototype,"height",2);Jt([c()],At.prototype,"w",2);Jt([c()],At.prototype,"showTable",2);Jt([c()],At.prototype,"hot",2);At=Jt([A("elec-chart")],At);const Ur=t=>kt(B.bill(t.id)),Vr=t=>t.stopPropagation();function Wr(t){return[{key:"number",label:a("מספר"),render:e=>n`<a data-content class="t1" href=${I.bill(e.id)} @click=${Vr}>${e.number?n`<span class="num">${e.number}</span>`:n`<span class="mut">${a("טיוטה")}</span>`}</a>`},...t?[]:[{key:"customer",label:a("לקוח"),render:e=>e.customer.name},{key:"account",label:a("חשבון"),render:e=>e.account_name}],{key:"period",label:a("תקופה"),render:e=>n`<span class="num">${jt(e.period.from,e.period.to)}</span>`},{key:"kwh",label:a("קוט״ש"),kind:"num",render:e=>O(e.kwh)},{key:"total",label:a("סה״כ לתשלום"),kind:"num",render:e=>qs(e.total)},{key:"state",label:a("מצב"),kind:"status",render:e=>Fs(e.state)},{key:"issued",label:a("הונפק"),hideBelow:"tablet",render:e=>n`<span class="num">${e.issue_date?C(e.issue_date):"-"}</span>`}]}function Ws(t,e){return e.phone?n`<div class="list" data-elec-bills>
      ${t.map(s=>n`<a data-content class="li" href=${I.bill(s.id)} data-bill-row=${s.id} data-bill-state=${s.state}>
          <div class="grow"><div class="t1">${s.number?n`<span class="num">${s.number}</span>`:a("טיוטה")} · ${s.account_name}</div><div class="t2">${jt(s.period.from,s.period.to)} · <span class="num">${O(s.kwh)}</span> ${a("קוט״ש")}</div></div>
          <div style="text-align:end"><b class="num">${qs(s.total)}</b><div style="margin-block-start:4px">${Bs(s.state)}</div></div>
        </a>`)}
    </div>`:n`<sw-table class="t card flush" data-elec-bills no-focus-rows .columns=${Wr(!!e.compact)} .rows=${t}
    .rowAttrs=${s=>({"data-bill-row":String(s.id),"data-bill-state":String(s.state)})}
    @row-select=${s=>Ur(s.detail.row)}></sw-table>`}let Cs=null,Ps=!1;const zs=new Set,rt=()=>Cs,Kr=()=>Ps;function sl(t,e=!!t){if(!(!t&&!Cs&&e===Ps)){Cs=t,Ps=e;for(const s of zs)s.requestUpdate()}}class rs{constructor(e){this.host=e,e.addController(this)}hostConnected(){zs.add(this.host)}hostDisconnected(){zs.delete(this.host)}}var Gr=Object.defineProperty,Yr=Object.getOwnPropertyDescriptor,$t=(t,e,s,r)=>{for(var i=r>1?void 0:r?Yr(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Gr(e,s,i),i};let ht=class extends vt{constructor(){super(...arguments),this.live=new rs(this),this.accountId="",this.tab="status",this.st="loading",this.err="",this.status=null,this.hist=null,this.histMonths=12,this.histSt="loading",this.bills=[],this.billsSt="loading",this.createOpen=!1,this.tabRow=new Zi(this,"area"),this.flash="",this.loaded=""}willUpdate(t){t.has("accountId")&&this.accountId&&this.loaded!==this.accountId&&(this.loaded=this.accountId,this.load()),(t.has("tab")||t.has("accountId"))&&this.accountId&&(this.tab==="history"&&this.loadHistory(),this.tab==="bills"&&this.loadBills())}async load(){this.st="loading";try{this.flash=Qi(),this.status=await w().accountStatus(this.accountId),this.st="ready"}catch(t){this.err=L(t),this.st="error"}}async loadHistory(){this.histSt="loading";try{this.hist=await w().accountHistory(this.accountId,this.histMonths),this.histSt=this.hist.rows.some(t=>t.kwh!==null)||Vs(this.hist.comparison)?"ready":"empty"}catch{this.histSt="error"}}async loadBills(){this.billsSt="loading";try{this.bills=(await w().listBills({account_id:this.accountId})).items,this.billsSt=this.bills.length?"ready":"empty"}catch{this.billsSt="error"}}head(t){const s=this.status?.account;return n`<div class="row"><a class="btn ghost sm" href=${I.accounts()} data-back>${a("→ חשבונות")}</a></div>
      <div class="row">
        <div><b class="h2" data-account-name>${s?.name??""}</b>
          <div class="mut">${s?n`${t.bills&&s.customer?n`<a data-content class="lnk" href=${I.customer(s.customer.id)}>${s.customer.name}</a>`:ne(s)} · ${Es(s.period_months,s.period_anchor_day,s.period_anchor_month)}`:""}</div></div>
        <span class="sp"></span>
        ${t.bills&&s?n`<sw-button variant="primary" data-create-bill @click=${()=>this.createOpen=!0}>${a("הפקת חיוב")}</sw-button>`:d}
        ${t.manage&&s?n`<a class="btn" data-edit-account href=${I.account(s.id,"edit")}>${a("עריכה")}</a>`:d}
      </div>
      ${this.tabRow.row({section:"infra.electricity.account",label:a("חלקי החשבון"),at:this.tab,items:gi.filter(r=>r.id!=="bills"||t.bills).map(r=>({...r,href:I.account(this.accountId,r.id==="status"?"":r.id),attrs:{"data-tab":r.id}}))})}`}render(){const t=F();return t.view?this.tab==="bills"&&!t.bills?n`<div class="page" data-elec="account" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לחיובים"))}</div>`:this.st==="loading"?n`<div class="page" data-elec="account" data-state="loading">${_t(5)}</div>`:this.st==="error"||!this.status?n`<div class="page" data-elec="account" data-state="error"><div class="row"><a class="btn ghost sm" href=${I.accounts()}>${a("→ חשבונות")}</a></div>${P("error","warning",this.err||a("לא ניתן לטעון את החשבון"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`:n`<div class="page" data-elec="account" data-state="ready" data-tab-now=${this.tab}>
      ${this.head(t)}
      ${this.flash?z("warn",this.flash):d}
      ${this.tab==="status"?this.renderStatus(this.status,t):this.tab==="history"?this.renderHistory(t):this.renderBills()}
      <elec-bill-create .account=${this.status.account} ?open=${this.createOpen} @close=${()=>this.createOpen=!1}></elec-bill-create>
    </div>`:n`<div class="page" data-elec="account" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לצפות בחשבון"))}</div>`}meterColumns(t,e){return[{key:"name",label:a("מונה"),render:s=>n`${rt()?.name(s.meter_id,s.name,t.account.id)??n`<b>${s.name}</b>`}${s.stale?n` <span class="chip" data-tone="warn">${a("לא מדווח")}</span>`:d}`,foot:()=>a("סה״כ לחיוב")},...rt()?.hasPower(t.rows.map(s=>s.meter_id))?[{key:"now",label:rt()?.powerTitle??"",kind:"num",render:s=>rt()?.power(s.meter_id)??d}]:[],...e?[{key:"start",label:a("קריאה בתחילת התקופה"),kind:"num",render:s=>oe(s.start)},{key:"end",label:a("קריאה נוכחית"),kind:"num",render:s=>oe(s.end)}]:[],{key:"kwh",label:a("צריכה"),kind:"num",render:s=>O(s.kwh)},{key:"factor",label:a("חלק"),kind:"num",render:s=>String(s.factor)},{key:"part",label:a("לחיוב (קוט״ש)"),kind:"num",render:s=>n`<b>${O(s.part)}</b>`,foot:()=>ie(t.kwh)}]}historyColumns(t,e,s){const r=[{key:"label",label:a("תקופה"),render:i=>b(i.label)},{key:"kwh",label:a("קוט״ש"),kind:"num",render:i=>n`${e(i)}`},{key:"change",label:a("שינוי"),kind:"num",render:i=>s(i)}];return t&&r.push({key:"amount",label:a("סכום"),kind:"num",render:i=>i.amount!==void 0?O(i.amount)+" ₪":""},{key:"bill",label:a("חיוב"),kind:"status",render:i=>i.bill?n`<a data-content class="lnk num" href=${I.bill(i.bill.id)}>${i.bill.number}</a> ${Fs(i.bill.state)}`:n`<span class="mut">-</span>`}),r}renderStatus(t,e){const s=t.rows.some(p=>p.start!==null),r=t.customer,i=t.rows,o=t.period,l=o?n`<div class="tile"><div class="k">${a("יום")} ${b(o.day)} ${a("מתוך")} ${b(o.days)}</div><div class="prog" style="margin-block-start:14px" role="progressbar" aria-valuenow=${o.day} aria-valuemin="0" aria-valuemax=${o.days}><i style="inline-size:${Math.round(o.day/o.days*100)}%"></i></div></div>`:n`<div class="tile" data-no-period><div class="k">${a("תקופה")}</div><div class="v mut">${a("אין עדיין תקופה פעילה")}</div></div>`,h=n`${t.error?z("warn",t.error):d}${t.stale?z("warn",n`<b>${t.stale.meter}</b> ${a("לא מדווח")}${t.stale.since?n` ${a("מאז")} ${b(t.stale.since)}`:""}. ${a("הצריכה תיספר כשהמונה יחזור לדווח.")}`):d}
      ${t.notes.map(p=>z("warn",p.text??p.text_he))}
      ${t.gaps.map(p=>z("warn",n`<span data-billing-gap=${p.from}>${a("פער בחיובים: הימים {from} - {to} נמצאים בין חיובים שהונפקו ואינם כלולים באף חיוב.",{from:C(p.from),to:C(p.to)})}</span>`))}
      <div class="tiles" data-elec-tiles>
        <div class="tile"><div class="k">${a("צריכה בתקופה")}</div><div class="v">${b(ie(t.kwh))}<span class="u">${a("קוט״ש")}</span></div></div>
        ${l}
        <div class="tile"><div class="k">${a("צפי לסוף התקופה")}</div><div class="v">${b(Ji(t.forecast_kwh))}<span class="u">${a("קוט״ש")}</span></div></div>
        ${t.amount_so_far!==void 0?n`<div class="tile" data-tile="amount"><div class="k">${a("סכום עד כה")}</div><div class="v">${b(t.amount_so_far)}<span class="u">₪</span></div></div>`:n`<div class="tile"><div class="k">${a("ממוצע ליום")}</div><div class="v">${b(ie(t.avg_per_day))}<span class="u">${a("קוט״ש")}</span></div></div>`}
      </div>
      <div class="card ${this.phone?"":"flush"}"><div class="hd"><b class="h3">${a("מונים בנוסחה")}</b><span class="sp"></span><span class="mut">${t.account.formula.sentence_he}</span></div>
        ${this.phone?n`<div class="list">${i.map(p=>n`<div class="li"><div class="grow"><div class="t1">${rt()?.name(p.meter_id,p.name,t.account.id)??p.name}${p.factor?n` <span class="mut">(${p.factor})</span>`:d}</div><div class="t2">${s&&p.start!==null?n`${b(O(p.start))} ${a("←")} ${b(oe(p.end))}`:n`${b(O(p.kwh))} ${a("קוט״ש")}`}${rt()?.hasPower([p.meter_id])?n` · ${rt()?.power(p.meter_id)}`:d}</div></div><b class="num">${O(p.part)}</b></div>`)}</div>
            <div class="row" style="margin-block-start:10px"><b>${a("סה״כ לחיוב")}</b><span class="sp"></span><b class="num">${ie(t.kwh)}</b></div>`:n`<sw-table bare static-rows class="t" data-elec-meters .columns=${this.meterColumns(t,s)} .rows=${i}></sw-table>`}
      </div>`,u=n`<div class="card"><div class="hd"><b class="h3">${a("לקוח")}</b><span class="sp"></span>${e.bills&&r?n`<a class="btn ghost sm" href=${I.customer(r.id)}>${a("כרטיס לקוח")}</a>`:d}</div>
        <dl class="kv"><dt>${a("שם")}</dt><dd>${ne(t.account)}</dd><dt>${a("מספר לקוח")}</dt><dd>${b(t.account.customer?.customer_number??Fa)}</dd>${e.bills&&r?.phone?n`<dt>${a("טלפון")}</dt><dd>${b(r.phone)}</dd>`:d}${e.bills&&r?.email?n`<dt>${a("דוא״ל")}</dt><dd>${b(r.email)}</dd>`:d}</dl></div>
      ${t.price&&e.bills?n`<div class="card" data-card="price"><div class="hd"><b class="h3">${a("מחיר")}</b></div><dl class="kv"><dt>${a("תעריף")}</dt><dd>${t.price.tariff}</dd><dt>${a("לפני מע״מ")}</dt><dd>${b(J(t.price.ex_vat)+" ₪")}</dd><dt>${a("כולל מע״מ")}</dt><dd>${b(J(t.price.inc_vat)+" ₪")}</dd><dt>${a("מע״מ")}</dt><dd>${b(t.price.vat+"%")}</dd></dl></div>`:t.account.tariff.kind==="tou"&&e.bills?n`<div class="card" data-card="price" data-kind="tou"><div class="hd"><b class="h3">${a("מחיר")}</b></div><dl class="kv"><dt>${a("תעריף")}</dt><dd>${t.account.tariff.name}</dd><dt>${a("חישוב")}</dt><dd>${a("לפי שעות (תעו״ז)")}</dd></dl></div>`:d}
      <div class="card" data-card="next"><div class="hd"><b class="h3">${a("חיוב הבא")}</b></div>${t.next?this.nextBill(t.next,t.account.auto_mode):n`<div class="mut" data-no-next>${a("אין עדיין תקופה הבאה")}</div>`}</div>`;return n`<div class="cols side-l"><div class="col">${h}</div><div class="col">${u}</div></div>`}nextBill(t,e){return n`<dl class="kv"><dt>${a("תקופה")}</dt><dd>${b(C(t.from))} - ${b(C(t.to))}</dd><dt>${a("מספר צפוי")}</dt><dd>${b(t.number)}</dd>${e!=="off"?n`<dt>${e==="issue"?a("הנפקה אוטומטית"):a("טיוטה אוטומטית")}</dt><dd>${b(C(t.draft_on))}</dd>`:d}</dl>`}renderHistory(t){if(this.histSt==="loading")return _t(5);if(this.histSt==="error")return P("error","warning",a("לא ניתן לטעון את ההיסטוריה"),{label:a("נסה שוב"),run:()=>void this.loadHistory()});const e=this.hist;if(this.histSt==="empty")return P("empty","bolt",a("אין עדיין נתוני עבר לחשבון"));const s=t.bills,r=[...e.rows].reverse(),i=l=>l.kwh===null?n`<span class="mut" data-no-data>${a("אין נתונים")}</span>`:n`${b(O(l.kwh))}${l.status==="partial"?n` <span class="chip c-warn nodot" data-tone="warn" data-nodot data-partial>${a("חלקי")}</span>`:d}`,o=l=>l.change_pct!==null?(l.change_pct>0?"+":"")+l.change_pct.toFixed(1)+"%":"-";return n`<div class="card" data-elec-history><div class="hd"><b class="h3">${a("צריכה לפי תקופה")}</b><span class="sp"></span>
        <sw-segmented label=${a("טווח")} value=${String(this.histMonths)} @change=${l=>this.setMonths(Number(l.detail.value))}
        .options=${[{value:"12",label:a("12 תקופות"),attrs:{"data-months":"12"}},{value:"24",label:a("24 תקופות"),attrs:{"data-months":"24"}}]}></sw-segmented></div>
      <elec-chart .series=${e.comparison} table="details" .height=${this.phone?200:220}></elec-chart></div>
      <div class="card ${this.phone?"":"flush"}">${this.phone?n`<div class="list">${r.map(l=>n`<div class="li" data-history-row data-status=${l.status}><div class="grow"><div class="t1">${b(l.label)}</div><div class="t2">${i(l)}${l.kwh!==null?n` ${a("קוט״ש")}`:""}${l.change_pct!==null?n` · ${b(o(l))}`:d}</div></div>${s&&l.amount!==void 0?n`<b class="num">${O(l.amount)} ₪</b>`:d}</div>`)}</div>`:n`<sw-table bare static-rows class="t" data-elec-history-table .columns=${this.historyColumns(s,i,o)} .rows=${r}
            .rowAttrs=${l=>({"data-history-row":!0,"data-status":String(l.status)})}></sw-table>`}</div>`}setMonths(t){this.histMonths=t,this.loadHistory()}renderBills(){return this.billsSt==="loading"?_t(4):this.billsSt==="error"?P("error","warning",a("לא ניתן לטעון את החיובים"),{label:a("נסה שוב"),run:()=>void this.loadBills()}):this.billsSt==="empty"?P("empty","bolt",a("אין חיובים לחשבון הזה"),{label:a("הפקת חיוב"),primary:!0,run:()=>this.createOpen=!0}):Ws(this.bills,{phone:this.phone,compact:!0})}};$t([y()],ht.prototype,"accountId",2);$t([y()],ht.prototype,"tab",2);$t([c()],ht.prototype,"st",2);$t([c()],ht.prototype,"err",2);$t([c()],ht.prototype,"status",2);$t([c()],ht.prototype,"hist",2);$t([c()],ht.prototype,"histMonths",2);$t([c()],ht.prototype,"histSt",2);$t([c()],ht.prototype,"bills",2);$t([c()],ht.prototype,"billsSt",2);$t([c()],ht.prototype,"createOpen",2);$t([c()],ht.prototype,"flash",2);ht=$t([A("elec-account-page")],ht);var Xr=Object.defineProperty,Zr=Object.getOwnPropertyDescriptor,bt=(t,e,s,r)=>{for(var i=r>1?void 0:r?Zr(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Xr(e,s,i),i};function Qr(t){return[{key:"name",label:a("מונה"),render:e=>e.name,foot:()=>a("צריכת החשבון")},{key:"kwh",label:a("צריכה (קוט״ש)"),kind:"num",render:e=>O(e.kwh),foot:()=>n`<span part=${t.negative?"bad":d} data-formula-result>${O(t.result_kwh??0)}</span>`}]}let ot=class extends Nt{constructor(){super(...arguments),this.meters=[],this.tokens=[],this.preset="custom",this.mode="builder",this.text="",this.textIssues=[],this.selected=-1,this.menu=!1,this.mainId="",this.pctVal="30",this.preview=null,this.previewErr="",this.skin=new Qt(this),this.seq=0,this.timer=0,this.lastKey="",this.nameOf=t=>this.meters.find(e=>e.id===t)?.name??t,this.idOf=t=>this.meters.find(e=>e.name.trim()===t.trim())?.id??null,this.lastOf=t=>this.meters.find(e=>e.id===t)?.last_period_kwh??null}willUpdate(t){t.has("meters")&&!this.mainId&&(this.mainId=this.meters[0]?.id??""),t.has("tokens")&&this.tokens.length&&(this.preset=ta(this.tokens,this.meters.map(e=>e.id)))}updated(t){t.has("tokens")&&(this.selected=Math.min(this.selected,this.tokens.length-1),this.mode==="text"&&!this.textIssues.length&&(this.text=ea(this.tokens,this.nameOf)),this.scheduleCheck())}parse(){return Ms(this.tokens)}emit(t,e=this.preset){this.preset=e,this.tokens=t,this.selected=-1;const s=Ms(t),r={tokens:t,ast:s.ast,valid:!s.issues.length&&!!s.ast,preset:e};this.dispatchEvent(new CustomEvent("change",{detail:r,bubbles:!0,composed:!0}))}edit(t){this.emit(t,ta(t,this.meters.map(e=>e.id)))}scheduleCheck(){window.clearTimeout(this.timer);const t=this.parse(),e=JSON.stringify(t.ast);if(!t.ast||t.issues.length){this.preview=null,this.previewErr="",this.lastKey="";return}if(e===this.lastKey){this.emitChecked();return}this.timer=window.setTimeout(()=>void this.runCheck(t.ast,e),150)}async runCheck(t,e){const s=++this.seq;try{const r=await w().checkFormula(t);if(s!==this.seq)return;this.lastKey=e,this.preview=r,this.previewErr=""}catch(r){if(s!==this.seq)return;this.preview=null,this.previewErr=L(r)}this.emitChecked()}emitChecked(){const t=!!this.preview&&!this.preview.negative&&!this.previewErr;this.dispatchEvent(new CustomEvent("checked",{detail:{ok:t,result:this.preview?.result_kwh??null,negative:this.preview?.negative??!1,error:this.previewErr},bubbles:!0,composed:!0}))}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.timer)}applyPreset(t){const e=this.meters.map(r=>r.id);if(t==="custom"){this.preset="custom";return}const s=t==="pct"?Os("pct",[this.mainId||e[0]],{pct:this.pctVal}):Os(t,e,{main:this.mainId});this.emit(s,t)}add(t){const e=[...this.tokens],s=this.selected>=0?this.selected+1:e.length;e.splice(s,0,t),this.edit(e),this.selected=s}addMeter(t){this.menu=!1,this.add({t:"m",id:t})}addOp(t){this.add({t:"op",v:t})}togglePercent(){const t=this.selected>=0?this.selected:this.tokens.length-1,e=this.tokens[t];if(e?.t!=="n")return;const s=[...this.tokens];s[t]={...e,pct:!e.pct},this.edit(s),this.selected=t}backspace(){const t=[...this.tokens],e=this.selected>=0?this.selected:t.length-1;e<0||(t.splice(e,1),this.edit(t),this.selected=Math.min(e-1,t.length-1))}addNumber(t,e){this.add({t:"n",v:t,pct:e})}setMode(t){t!==this.mode&&(t==="text"?(this.text=ea(this.tokens,this.nameOf),this.textIssues=[]):this.textIssues.length&&(this.textIssues=[]),this.mode=t)}onText(t){this.text=t.target.value;const e=tr(this.text,this.idOf);if(this.textIssues=e.issues,!e.issues.length)this.edit(e.toks);else{const s={tokens:this.tokens,ast:null,valid:!1,preset:this.preset};this.dispatchEvent(new CustomEvent("change",{detail:s,bubbles:!0,composed:!0}))}}tok(t,e,s){const r=`tok ${t.t==="m"?"m":t.t==="op"?"op":"k"} ${s.has(e)?"bad":""} ${this.selected===e?"sel":""}`,i=()=>this.selected=this.selected===e?-1:e;if(t.t==="m"){const o=this.lastOf(t.id);return n`<button type="button" class=${r} data-tok="meter" aria-pressed=${this.selected===e} @click=${i}>${this.nameOf(t.id)}${o!==null?n`<small class="num">${O(o)}</small>`:d}</button>`}return t.t==="op"?n`<button type="button" class=${r} data-tok="op" aria-pressed=${this.selected===e} aria-label=${t.v==="*"?a("כפל"):t.v==="-"?a("מינוס"):t.v==="+"?a("פלוס"):t.v==="/"?a("חילוק"):t.v} @click=${i}>${t.v==="*"?"×":t.v==="-"?"−":t.v==="/"?"÷":t.v}</button>`:n`<button type="button" class=${r} data-tok="num" aria-pressed=${this.selected===e} @click=${i}><span class="num">${t.v}${t.pct?"%":""}</span></button>`}render(){const t=this.parse(),e=new Set(t.issues.map(p=>p.at).filter(p=>p>=0)),s=this.preview,r=!!s?.negative,i=this.mode==="text"&&this.textIssues.length?this.textIssues.map(p=>p.message):t.issues.map(p=>p.message),o=i.length||r||this.previewErr,l=!i.length&&!r&&!this.previewErr&&!!t.ast&&!!s,h=this.tokens.length?er(this.tokens,this.nameOf):"",u=t.warnings;return n`<div data-elec="formula-editor" data-formula-state=${o?"error":l?"ok":"pending"} data-preset=${this.preset}>
      <div class="presets" role="group" aria-label=${a("תבנית נוסחה")}>
        ${sr.map(p=>n`<button type="button" class="preset" data-preset-btn=${p.id} aria-pressed=${this.preset===p.id} @click=${()=>this.applyPreset(p.id)}><b>${p.label}</b><span>${p.hint}</span></button>`)}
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
            <div class="mut">${a("שמות מונים בסוגריים מרובעים. פעולות: + − × ( ) ומספרים או אחוזים.")}</div>`:n`<div class="expr ${i.length||r?"err":""}" data-expr>
              ${this.tokens.length?this.tokens.map((p,f)=>this.tok(p,f,e)):n`<span class="mut">${a("הוסיפו מונה או בחרו תבנית")}</span>`}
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
            ${this.menu?n`<div class="menu" role="listbox" data-meter-menu>${this.meters.map(p=>n`<button type="button" role="option" data-meter-option=${p.id} @click=${()=>this.addMeter(p.id)}><span>${p.name}</span>${p.last_period_kwh!==null?n`<span class="mut num">${O(p.last_period_kwh)}</span>`:d}</button>`)}</div>`:d}`}
      ${h?n`<div class="mut" data-sentence>${h}</div>`:d}
      ${i.map(p=>z("err",p))}
      ${u.map(p=>z("warn",p))}
      ${r&&s?z("err",n`${a("התוצאה שלילית בתקופה האחרונה")} (${b(O(s.result_kwh??0))} ${a("קוט״ש")}). ${a("בדקו את הסימנים בנוסחה.")}`):d}
      ${this.previewErr?z("err",this.previewErr):d}
      ${l?z("ok",a("הנוסחה תקינה")):d}
      ${s&&!i.length?this.renderPreview(s):d}
    </div>`}renderPreview(t){return n`<div class="card soft" data-formula-preview>
      <div class="hd"><b class="h3">${a("בדיקה על {period}",{period:t.period_from?`${C(t.period_from)} - ${C(t.period_to)}`:a("התקופה האחרונה")})}</b></div>
      <sw-table bare static-rows class="t" .columns=${Qr(t)} .rows=${t.rows}></sw-table>
    </div>`}};ot.styles=[Tt,X`
      :host {
        display: flex;
        flex-direction: column;
        gap: 12px;
      }
      textarea.code {
        min-block-size: 76px;
        font-size: var(--sw-fs-lg);
      }
    `];bt([y({attribute:!1})],ot.prototype,"meters",2);bt([y({attribute:!1})],ot.prototype,"tokens",2);bt([c()],ot.prototype,"preset",2);bt([c()],ot.prototype,"mode",2);bt([c()],ot.prototype,"text",2);bt([c()],ot.prototype,"textIssues",2);bt([c()],ot.prototype,"selected",2);bt([c()],ot.prototype,"menu",2);bt([c()],ot.prototype,"mainId",2);bt([c()],ot.prototype,"pctVal",2);bt([c()],ot.prototype,"preview",2);bt([c()],ot.prototype,"previewErr",2);ot=bt([A("elec-formula-editor")],ot);function mt(t){const e=(t.device_name??"").trim(),s=(t.entity_name??"").trim()||t.name;return t.name&&t.name!==s&&t.name!==e?{primary:t.name,secondary:[...new Set([e,s].filter(i=>i&&i!==t.name))].join(" · ")}:{primary:e||s,secondary:e&&s!==e?s:""}}function Ga(t){return[t.name,t.device_name,t.entity_name].filter(Boolean).join(" ").toLowerCase()}const ha=120;function De(t,e){const s=t.trim(),r=s.toLocaleLowerCase(),i=!!s&&e.some(o=>o.trim().toLocaleLowerCase()===r);return s?s.length>ha?{name:s,error:a("השם ארוך מדי (עד {max} תווים)",{max:ha}),duplicate:i}:i?{name:s,error:Ya,duplicate:i}:{name:s,error:"",duplicate:i}:{name:s,error:a("צריך להזין שם למונה"),duplicate:!1}}const Ya=a("קיים כבר מונה בשם הזה, לא ניתן להקים שני מונים באותו שם"),Jr=a("השם החדש יופיע במסמכים חדשים. חשבוניות שכבר הונפקו לא ישתנו.");var tn=Object.defineProperty,en=Object.getOwnPropertyDescriptor,Et=(t,e,s,r)=>{for(var i=r>1?void 0:r?en(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&tn(e,s,i),i};let pt=class extends Nt{constructor(){super(...arguments),this.bubbleSkin=new Qt(this),this.mode="register",this.multi=!0,this.sensors=!1,this.selected=[],this.meters=null,this.q="",this.area="",this.items=[],this.phase="loading",this.error="",this.rejected=null,this.timer=0,this.seq=0}connectedCallback(){super.connectedCallback(),this.load()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}updated(t){t.has("meters")&&t.get("meters")!==void 0&&this.mode==="choose"&&this.load()}async load(){const t=++this.seq;this.phase="loading";try{const e=this.mode==="choose"?await this.loadChoose():this.fromCandidates(await Xs(this.q,this.area||void 0));if(t!==this.seq)return;this.items=e,this.phase="ready"}catch(e){if(t!==this.seq)return;this.error=tt(e),this.phase="error"}}async loadChoose(){const[t,e]=await Promise.all([this.meters?Promise.resolve(this.meters):js(),this.sensors?Xs("").catch(()=>[]):Promise.resolve([])]);return[...this.fromMeters(t),...this.fromSensors(e)]}fromCandidates(t){return t.map(e=>({id:e.entity_id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:e.value??"",verdict:e.already_added?"added":e.verdict,message:e.already_added?"":cs(e),sensor:!1}))}fromMeters(t){return t.map(e=>({id:e.id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:`${it(e.reading_kwh)} kWh`,verdict:e.status==="reporting"?"ok":"warn",message:e.status==="stale"?a("המונה לא מדווח כרגע"):e.status==="paused"?a("המונה מושהה"):"",sensor:!1,tag:e.status==="stale"?a("לא מדווח"):e.status==="paused"?a("מושהה"):void 0}))}fromSensors(t){return t.filter(e=>e.verdict!=="ok"&&!e.already_added).map(e=>({id:e.entity_id,name:e.name,device:e.device_name??"",entity:e.entity_name??"",area:e.area_name??"",value:e.value??"",verdict:e.verdict==="warn"?"warn":"rejected",message:e.verdict==="warn"?`${cs(e)} ${a("צריך להוסיף אותו קודם במסך המונים.")}`:cs(e),sensor:!0}))}listed(){if(this.phase!=="ready")return[];if(this.mode!=="choose")return this.items;const t=this.q.trim().toLowerCase();return this.items.filter(e=>(!this.area||e.area===this.area)&&(!t||Ga({name:e.name,device_name:e.device,entity_name:e.entity}).includes(t)||e.area.toLowerCase().includes(t)))}onSearch(t){this.q=t.target.value,this.mode!=="choose"&&(window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.load(),250))}onArea(t){this.area=t.target.value,this.mode!=="choose"&&this.load()}off(t){return t.sensor||t.verdict==="rejected"||t.verdict==="added"}toggle(t){if(this.off(t)){this.rejected=t.verdict==="added"?null:t;return}this.rejected=null;const e=this.selected.includes(t.id),s=this.multi?e?this.selected.filter(i=>i!==t.id):[...this.selected,t.id]:e?[]:[t.id];this.selected=s;const r={};for(const i of s){const o=this.items.find(l=>l.id===i);o&&(r[i]=mt({name:o.name,device_name:o.device,entity_name:o.entity}).primary)}this.dispatchEvent(new CustomEvent("change",{detail:{selected:s,names:r},bubbles:!0,composed:!0}))}chip(t){return t.verdict==="ok"?n`<span class="chip c-ok" data-verdict="ok">${a("מתאים")}</span>`:t.verdict==="warn"?n`<span class="chip c-warn" data-verdict="warn">${t.tag??a("אזהרה")}</span>`:t.verdict==="added"?n`<span class="chip c-acc" data-verdict="added">${a("נוסף")}</span>`:n`<span class="chip c-err" data-verdict="rejected">${a("לא מתאים")}</span>`}render(){const t=this.mode==="choose",e=[...new Set(this.items.map(r=>r.area).filter(Boolean))],s=this.listed();return n`
      <div class="head">
        <label class="inp">
          <sw-icon name="search" size="16"></sw-icon>
          <input type="search" data-picker-search placeholder=${t?a("חיפוש מונה לפי שם"):a("חיפוש לפי שם")} aria-label=${t?a("חיפוש מונה לפי שם"):a("חיפוש לפי שם")} .value=${this.q} @input=${this.onSearch} />
        </label>
        <label class="inp">
          <select data-picker-area aria-label=${a("אזור")} @change=${this.onArea}>
            <option value="" ?selected=${!this.area}>${a("כל האזורים")}</option>
            ${[...new Set([...e,this.area].filter(Boolean))].map(r=>n`<option value=${r} ?selected=${r===this.area}>${r}</option>`)}
          </select>
        </label>
      </div>
      ${this.rejected?n`<div class="alert err" role="alert" data-picker-reject><span class="x" aria-hidden="true">!</span><div><b>${mt({name:this.rejected.name,device_name:this.rejected.device,entity_name:this.rejected.entity}).primary}</b> ${a("לא נבחר.")} ${this.rejected.message}</div></div>`:d}
      ${this.phase==="loading"?n`<sw-state-panel state="loading" compact></sw-state-panel>`:d}
      ${this.phase==="error"?n`<sw-state-panel state="error" compact heading=${t?a("לא ניתן לטעון את המונים"):a("לא ניתן לטעון את החיישנים")} hint=${this.error} actionLabel=${a("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel>`:d}
      ${this.phase==="ready"&&!s.length?n`<sw-state-panel icon="bolt" state="empty" compact data-no-match heading=${t?this.items.length?a("לא נמצא מונה בשם הזה"):a("אין מונים עדיין"):a("לא נמצאו חיישנים")}></sw-state-panel>`:d}
      ${s.length?n`<div class="list scroll" role="listbox" aria-multiselectable=${this.multi?"true":"false"} aria-label=${t?a("מונים"):a("חיישנים")} data-picker-list>
            ${s.map(r=>{const i=this.selected.includes(r.id),o=this.off(r),l=mt({name:r.name,device_name:r.device,entity_name:r.entity});return n`<button type="button" class="li pick ${i?"sel":""} ${o?"dis":""} ${this.rejected?.id===r.id?"flag":""}" role="option" aria-selected=${i?"true":"false"} aria-disabled=${o?"true":"false"} data-picker-item=${r.id} data-verdict=${r.verdict} ?data-sensor=${r.sensor} @click=${()=>this.toggle(r)}>
                <span class="check ${i?"on":""} ${o?"dis":""}">${i?n`<sw-icon name="check" size="14"></sw-icon>`:d}</span>
                <span class="grow">
                  <div class="t1" data-picker-name>${l.primary}</div>
                  ${l.secondary?n`<div class="t2 ent" data-picker-entity title=${a("שם הישות")}>${l.secondary}</div>`:d}
                  <div class="t2">${r.area}${r.area&&r.value?" · ":""}<span class="num">${r.value}</span></div>
                  ${r.message&&(r.verdict==="warn"||r.verdict==="rejected")?n`<div class="t2 wrap" style="color:${r.verdict==="warn"?"var(--sw-warning-text)":"var(--sw-danger-text)"}">${r.message}</div>`:d}
                </span>
                ${this.chip(r)}
              </button>`})}
          </div>`:d}
    `}};pt.styles=[Tt,X`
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
    `];Et([y()],pt.prototype,"mode",2);Et([y({type:Boolean})],pt.prototype,"multi",2);Et([y({type:Boolean})],pt.prototype,"sensors",2);Et([y({attribute:!1})],pt.prototype,"selected",2);Et([y({attribute:!1})],pt.prototype,"meters",2);Et([c()],pt.prototype,"q",2);Et([c()],pt.prototype,"area",2);Et([c()],pt.prototype,"items",2);Et([c()],pt.prototype,"phase",2);Et([c()],pt.prototype,"error",2);Et([c()],pt.prototype,"rejected",2);pt=Et([A("elec-meter-picker")],pt);var sn=Object.defineProperty,an=Object.getOwnPropertyDescriptor,S=(t,e,s,r)=>{for(var i=r>1?void 0:r?an(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&sn(e,s,i),i};const fs=[a("בחירת מונים"),a("נוסחת החשבון"),a("מחיר ומע״מ"),a("תקופת חיוב"),a("כרטיס לקוח"),a("סיכום והפקה")],rn=/^[^\s@]+@[^\s@]+\.[^\s@]+$/,pa=()=>({name:"",customer_number:"",tax_id:"",address:"",phone:"",email:"",notes:""});let M=class extends vt{constructor(){super(...arguments),this.accountId="",this.loadSt="loading",this.step=1,this.reached=1,this.meters=[],this.tariffs=[],this.vat=null,this.settings=null,this.customers=[],this.nextNo="",this.meterIds=[],this.tokens=[],this.formulaValid=!1,this.formulaChecked=!1,this.tariffId="",this.tariffOpen=!1,this.tf={name:"",price:"",mode:"ex_vat",from:"",err:{},busy:!1,error:""},this.months=1,this.anchorDay=1,this.anchorMonth=1,this.firstStart="",this.custMode="new",this.custQ="",this.existingId="",this.nc=pa(),this.ncErr={},this.accName="",this.accNameErr="",this.auto="draft",this.afterSave="draft",this.saving=!1,this.saveErr="",this.sampleResult=null,this.numOpen=!1,this.numVal="",this.numPct=!0,this.numErr="",this.account=null,this.createdCustomerId="",this.draftPossible=()=>!!this.lastPeriod(),this.onFormula=t=>{this.tokens=t.detail.tokens,this.formulaValid=t.detail.valid,this.formulaChecked=!1},this.onChecked=t=>{this.formulaChecked=t.detail.ok&&this.formulaValid,this.sampleResult=t.detail.result}}connectedCallback(){super.connectedCallback(),this.init()}get edit(){return!!this.accountId}async init(){this.loadSt="loading";const t=F();try{const e=w(),[s,r,i,o,l,h]=await Promise.all([ar(),e.listTariffs(),e.getVat(),e.getSettings().catch(()=>null),t.view?e.listCustomers().catch(()=>[]):Promise.resolve([]),e.nextCustomerNumber().catch(()=>"")]);if(this.meters=s,this.tariffs=r,this.vat=i,this.settings=o,this.customers=l,this.nextNo=h,this.nc={...pa(),customer_number:h},this.tf={...this.tf,mode:o?.default_price_mode??"ex_vat",from:yt()},this.firstStart=yt(),r.length===1&&(this.tariffId=r[0].id),this.edit){const u=await e.getAccount(this.accountId);this.account=u,this.meterIds=u.formula.meter_ids,this.tokens=ir(u.formula.ast),this.formulaValid=!0,this.tariffId=u.tariff.id,this.months=u.period_months,this.anchorDay=u.period_anchor_day,this.anchorMonth=u.period_anchor_month,this.firstStart=u.first_period_start,this.auto=u.auto_mode,this.accName=u.name,this.existingId=u.customer?.id??"",this.custMode="existing",this.reached=6}this.loadSt="ready"}catch{this.loadSt="error"}}chosen(){return this.meterIds.map(t=>this.meters.find(e=>e.id===t)).filter(t=>!!t)}tariff(){return this.tariffs.find(t=>t.id===this.tariffId)}cust(){if(this.custMode==="existing"){const t=this.customers.find(e=>e.id===this.existingId)??(this.account?{name:ne(this.account),customer_number:this.account.customer?.customer_number??Fa,account_count:1}:null);return t?{name:t.name,number:t.customer_number,count:t.account_count}:{name:"",number:this.nextNo,count:0}}return{name:this.nc.name,number:this.nc.customer_number||this.nextNo,count:0}}canNext(){switch(this.step){case 1:return this.meterIds.length>0;case 2:return this.formulaValid&&this.formulaChecked;case 3:return!!this.tariffId&&!!this.vat?.current;case 4:return at(this.firstStart)&&this.anchorDay>=1&&this.anchorDay<=28;case 5:return!0;default:return!0}}goStep(t){t<1||t>6||t>this.reached||(this.step=t)}next(){this.step===5&&!this.validateStep5()||!this.canNext()||this.step>=6||(this.step===1&&this.enterFormula(),this.step+=1,this.reached=Math.max(this.reached,this.step),this.step===2&&(this.formulaChecked=!1))}enterFormula(){this.tokens.every(e=>e.t!=="m"||this.meterIds.includes(e.id))&&this.tokens.some(e=>e.t==="m")||(this.tokens=Os("sum",this.meterIds),this.formulaValid=!0,this.formulaChecked=!1)}validateStep5(){this.ncErr={},this.accNameErr="";let t=!0;return this.accName.trim()||(this.accNameErr=a("צריך לתת שם לחשבון"),t=!1),this.edit||(this.custMode==="new"?(this.nc.name.trim()||(this.ncErr={...this.ncErr,name:a("צריך לכתוב שם ללקוח")},t=!1),this.nc.email&&!rn.test(this.nc.email)&&(this.ncErr={...this.ncErr,email:a("כתובת דוא״ל לא תקינה")},t=!1),/^\d{1,9}$/.test(this.nc.customer_number)||(this.ncErr={...this.ncErr,customer_number:a("מספר לקוח הוא ספרות בלבד")},t=!1)):this.existingId||(t=!1)),t}async save(){if(this.saving)return;const t=this.tariff(),e=Ms(this.tokens).ast;if(!t||!e)return;this.saving=!0,this.saveErr="";const s=w();try{if(this.edit&&this.account){await s.updateAccount(this.account.id,this.account.revision,{name:this.accName.trim(),formula:{ast:e},tariff_id:this.tariffId,auto_mode:this.auto}),kt(B.account(this.account.id));return}let r=this.existingId;if(this.custMode==="new"){if(!this.createdCustomerId)try{const o=await s.createCustomer({name:this.nc.name.trim(),customer_number:this.nc.customer_number,address:this.nc.address,phone:this.nc.phone,email:this.nc.email,tax_id:this.nc.tax_id,notes:this.nc.notes});this.createdCustomerId=o.id}catch(o){const l=ve(o);this.ncErr=Object.keys(l).length?l:{customer_number:L(o)},!Object.keys(l).length&&!rr(o)&&(this.ncErr={name:L(o)}),this.step=5;return}r=this.createdCustomerId}const i=await s.createAccount({name:this.accName.trim(),customer_id:r,formula:{ast:e},tariff_id:this.tariffId,period_months:this.months,period_anchor_day:this.anchorDay,period_anchor_month:this.months===2?this.anchorMonth:1,first_period_start:this.firstStart,auto_mode:this.auto},this.draftPossible()?this.afterSave:"none");i.billError&&nr(a("החשבון נשמר, אבל לא נוצרה טיוטה: {error}",{error:i.billError})),kt(B.account(i.account.id))}catch(r){this.saveErr=L(r)}finally{this.saving=!1}}lastPeriod(){const t=yt(),e=se(t,this.months,this.anchorDay,this.months===2?this.anchorMonth:1),s=Re(e.from,-1);return!at(this.firstStart)||s<this.firstStart?null:{from:this.firstStart>se(s,this.months,this.anchorDay,this.months===2?this.anchorMonth:1).from?this.firstStart:se(s,this.months,this.anchorDay,this.months===2?this.anchorMonth:1).from,to:s}}renderStep1(){const t=this.chosen();return n`<elec-meter-picker mode="choose" multi sensors .meters=${this.meters} .selected=${this.meterIds} data-meter-picker
        @change=${e=>this.meterIds=e.detail.selected}></elec-meter-picker>
      <div class="row" data-chosen><span class="chip c-acc nodot">${t.length===1?a("נבחרו 1 מונה"):a("נבחרו {n} מונים",{n:t.length})}</span><span class="mut">${t.map(e=>mt(e).primary).join(", ")}</span></div>`}renderStep2(){return n`<elec-formula-editor .meters=${this.chosen()} .tokens=${this.tokens} @change=${this.onFormula} @checked=${this.onChecked} @number-request=${()=>{this.numOpen=!0,this.numErr=""}}></elec-formula-editor>`}confirmNumber(){const t=this.numVal.trim().replace(",",".");if(!/^\d+(\.\d+)?$/.test(t)||Number(t)<=0){this.numErr=a("צריך להקליד מספר גדול מאפס");return}if(this.numPct&&Number(t)>1e3){this.numErr=a("האחוז גדול מדי");return}this.numOpen=!1,this.numErr="",this.renderRoot.querySelector("elec-formula-editor")?.addNumber(t,this.numPct),this.numVal=""}renderNumberDialog(){return n`<elec-dialog heading=${a("הוספת מספר")} ?open=${this.numOpen} data-number-dialog @close=${()=>this.numOpen=!1}>
      <div class="fld"><label for="numv">${a("ערך")}</label>
        <input id="numv" class="ltr ${this.numErr?"err":""}" data-number-input inputmode="decimal" .value=${this.numVal} @input=${t=>{this.numVal=t.target.value,this.numErr=""}} @keydown=${t=>t.key==="Enter"&&this.confirmNumber()} />
        ${this.numErr?n`<div class="msg" role="alert">${this.numErr}</div>`:d}</div>
      <sw-segmented label=${a("סוג")} value=${this.numPct?"pct":"num"} @change=${t=>this.numPct=t.detail.value==="pct"}
        .options=${[{value:"pct",label:a("אחוז"),attrs:{"data-number-kind":"pct"}},{value:"num",label:a("מספר"),attrs:{"data-number-kind":"num"}}]}></sw-segmented>
      <sw-button variant="primary" slot="actions" data-number-ok @click=${()=>this.confirmNumber()}>${a("הוספה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.numOpen=!1}>${a("ביטול")}</sw-button>
    </elec-dialog>`}exOf(t){const e=t.current,s=this.vat?.current?Number(this.vat.current.rate_percent)/100:0,r=e?Number(e.price):0;return e?.price_mode==="inc_vat"?{ex:r/(1+s),inc:r,vat:s}:{ex:r,inc:r*(1+s),vat:s}}renderStep3(){const t=this.tariff(),e=this.vat?.current;return n`${e?d:z("err",n`${a("לא הוגדר שיעור מע״מ.")} <a class="lnk" href=${I.settings("prices")}>${a("הגדרת שיעור מע״מ")}</a>`)}
      ${this.tariffs.length?n`<div class="list" role="radiogroup" aria-label=${a("תעריף")} data-tariff-list>
        ${this.tariffs.map(s=>n`<label class="li ${s.id===this.tariffId?"sel":""}" data-tariff-row=${s.id}><input type="radio" name="tariff" .checked=${s.id===this.tariffId} @change=${()=>this.tariffId=s.id} /><span class="ind"></span>
          <div class="grow"><div class="t1">${s.name}</div><div class="t2">${s.current?.price_mode==="inc_vat"?a("הוזן כולל מע״מ"):a("הוזן לפני מע״מ")} ${a("· בתוקף מ-")}${b(C(s.current?.effective_from??""))}</div></div>${s.kind==="tou"?n`<span class="chip c-acc nodot">${a("לפי שעות")}</span>`:n`<b class="num">${J(s.current?.price??0)} ₪</b>`}</label>`)}</div>
        <div class="row"><sw-button variant="ghost" size="sm" data-new-tariff @click=${()=>this.tariffOpen=!0}>${a("+ תעריף חדש")}</sw-button></div>`:P("empty","bolt",a("אין תעריפים עדיין"),{label:a("+ תעריף חדש"),primary:!0,run:()=>this.tariffOpen=!0})}
      ${t&&e?this.priceCard(t):d}`}priceCard(t){if(t.kind==="tou"){const i=t.current?.definition;return n`<div class="card soft" data-price-card data-kind="tou"><dl class="kv"><dt>${a("תעריף")}</dt><dd>${a("לפי שעות (תעו״ז)")}${i?n`: ${i.bands.map(o=>Y("bands",o,t.current?.names_en)).join(" / ")}, ${i.seasons.map(o=>Y("seasons",o,t.current?.names_en)).join(" / ")}`:d}</dd>
        <dt>${a("מע״מ")}</dt><dd>${b(sa(this.vat?.current?.rate_percent??0))} <span class="mut">${a("(מההגדרות)")}</span></dd></dl>
        <div class="mut" style="margin-block-start:8px">${a("הסכום מחושב לפי שעות הצריכה בפועל, בכל פס ועונה במחיר שלהם.")}</div></div>`}const e=this.exOf(t),s=this.sampleKwh(),r=t.current?.price_mode==="inc_vat"?It(s*e.inc):It(It(s*e.ex)+It(It(s*e.ex)*e.vat));return n`<div class="card soft" data-price-card><dl class="kv"><dt>${a("מחיר לקוט״ש לפני מע״מ")}</dt><dd>${b(J(e.ex)+" ₪")}</dd><dt>${a("מע״מ")}</dt><dd>${b(sa(this.vat?.current?.rate_percent??0))} <span class="mut">${a("(מההגדרות)")}</span></dd><dt>${a("מחיר לקוט״ש כולל מע״מ")}</dt><dd>${b(J(e.inc)+" ₪")}</dd>
      ${s?n`<dt>${a("לדוגמה,")} ${Ss(Re(se(yt(),1,1,1).from,-1))}</dt><dd>${b(O(s))} ${a("קוט״ש =")} ${b(O(r)+" ₪")}</dd>`:d}</dl></div>`}sampleKwh(){return this.sampleResult!==null&&this.sampleResult>0?this.sampleResult:0}periodColumns(t){return[{key:"period",label:a("תקופה"),render:e=>n`<span class="num">${jt(e.from,e.to)}</span>`},{key:"number",label:a("מספר חיוב"),render:e=>n`<span class="num">${aa(e.to,t,"")}</span>`}]}renderStep4(){const t=this.months===2?this.anchorMonth:1,e=at(this.firstStart)?or(this.firstStart,this.months,this.anchorDay,t,"",3):[],s=this.cust(),r=this.anchorDay<1||this.anchorDay>28;return n`<div class="form">
        <div class="fld"><span class="lbl" id="len">${a("אורך תקופה")}</span><sw-segmented label=${a("אורך תקופה")} ?disabled=${this.edit} value=${String(this.months)} @change=${i=>this.months=Number(i.detail.value)}
        .options=${[{value:"1",label:a("חודשית"),attrs:{"data-months":"1"}},{value:"2",label:a("דו-חודשית"),attrs:{"data-months":"2"}}]}></sw-segmented></div>
        ${this.months===2?n`<sw-field class="fld" label=${a("חודש פתיחת המחזור")}><select id="am" data-anchor-month ?disabled=${this.edit} @change=${i=>this.anchorMonth=Number(i.target.value)}>${lr.map((i,o)=>n`<option value=${o+1} ?selected=${this.anchorMonth===o+1}>${i}</option>`)}</select></sw-field>`:d}
        <sw-field class="fld" label=${a("יום תחילת תקופה")} unit=${a("בחודש")}><input id="ad" class="ltr ${r?"err":""}" type="number" min="1" max="28" data-anchor-day aria-invalid=${r?"true":"false"} ?disabled=${this.edit} .value=${String(this.anchorDay)} @input=${i=>this.anchorDay=Number(i.target.value)} />
          ${r?n`<div class="msg" role="alert" slot="message">${a("היום חייב להיות בין 1 ל-28")}</div>`:d}</sw-field>
        <sw-field class="fld" label=${a("תחילת החיוב הראשון")}><input id="fs" type="date" lang=${Ct()} class="ltr ${at(this.firstStart)?"":"err"}" aria-invalid=${at(this.firstStart)?"false":"true"} data-first-start ?disabled=${this.edit} .value=${this.firstStart} @change=${i=>this.firstStart=i.target.value} />
          ${at(this.firstStart)?d:n`<div class="msg" role="alert" slot="message">${a("צריך לבחור תאריך")}</div>`}</sw-field>
      </div>
      <div class="card flush soft"><div class="hd"><b class="h3">${a("התקופות הבאות")}</b></div>${e.length?n`<sw-table bare static-rows class="t" data-periods .columns=${this.periodColumns(s.number)} .rows=${e}></sw-table>`:n`<div class="mut" style="padding:0 16px 14px">${a("בחרו תאריך התחלה")}</div>`}</div>`}renderStep5(){const t=(i,o,l={})=>{const h=this.ncErr[i];return n`<div class="fld ${l.wide?"wide":""}"><label for="c-${i}">${o}</label>
        ${l.area?n`<textarea id="c-${i}" name=${i} .value=${this.nc[i]} placeholder=${l.ph??""} @input=${u=>this.nc={...this.nc,[i]:u.target.value}}></textarea>`:n`<input id="c-${i}" name=${i} class="${l.ltr?"ltr":""} ${h?"err":""}" aria-invalid=${h?"true":"false"} placeholder=${l.ph??""} .value=${this.nc[i]} @input=${u=>{this.nc={...this.nc,[i]:u.target.value},this.ncErr[i]&&(this.ncErr={...this.ncErr,[i]:""})}} />`}
        ${h?n`<div class="msg" role="alert" data-field-error=${i}>${h}</div>`:d}</div>`},e=this.customers.find(i=>i.id===this.existingId),s=this.custQ.trim(),r=this.customers.filter(i=>!s||i.name.includes(s)||i.customer_number.includes(s));return n`${this.edit?z("info",n`${a("הלקוח של חשבון קיים לא משתנה כאן.")} <b>${this.account?ne(this.account):""}</b>`):n`<sw-segmented label=${a("לקוח")} style="align-self:flex-start" value=${this.custMode} @change=${i=>this.custMode=i.detail.value}
        .options=${[{value:"new",label:a("לקוח חדש"),attrs:{"data-cust-mode":"new"}},{value:"existing",label:a("לקוח קיים"),attrs:{"data-cust-mode":"existing"}}]}></sw-segmented>`}
      ${this.edit?d:this.custMode==="existing"?n`<input type="search" data-cust-search style="max-inline-size:none" aria-label=${a("חיפוש לקוח")} placeholder=${a("חיפוש לקוח")} .value=${this.custQ} @input=${i=>this.custQ=i.target.value} />
            <div class="list" role="radiogroup" aria-label=${a("לקוח קיים")} data-cust-list>${r.map(i=>n`<label class="li ${i.id===this.existingId?"sel":""}" data-cust-row=${i.id}><input type="radio" name="cust" .checked=${i.id===this.existingId} @change=${()=>this.existingId=i.id} /><span class="ind"></span><div class="grow"><div class="t1">${i.name}</div><div class="t2">${a("מספר לקוח")} ${b(i.customer_number)} · ${As(`{n} ${a("חשבונות")}`,{n:i.account_count})}</div></div></label>`)}
              ${r.length?d:n`<div class="mut">${a("לא נמצא לקוח")}</div>`}</div>
            ${e&&e.account_count>0?z("warn",n`${e.account_count===1?a("ללקוח יש כבר 1 חשבון."):a("ללקוח יש כבר {n} חשבונות.",{n:e.account_count})} ${a("חיובים של אותו לקוח שמסתיימים באותו חודש יקבלו סיומת רצה, למשל")} <b class="num">${aa(se(yt(),1,1,1).to,e.customer_number,"")}/2</b>.`,"i"):d}`:n`<div class="form">${t("name",a("שם הלקוח"),{wide:!0})}${t("customer_number",a("מספר לקוח"),{ltr:!0})}${t("tax_id",a("ח.פ. / ע.מ. (לא חובה)"),{ltr:!0,ph:a("לא חובה")})}${t("address",a("כתובת למשלוח החיוב"),{wide:!0})}${t("phone",a("טלפון"),{ltr:!0})}${t("email",a("דוא״ל"),{ltr:!0})}${t("notes",a("הערות"),{wide:!0,ph:a("לא חובה"),area:!0})}</div>`}
      <div class="fld"><label for="an">${a("שם החשבון")}</label><input id="an" name="account_name" data-account-name class="${this.accNameErr?"err":""}" .value=${this.accName} placeholder=${a("למשל: סטודיו אורן - קומה 1")} @input=${i=>{this.accName=i.target.value,this.accNameErr=""}} />
        ${this.accNameErr?n`<div class="msg" role="alert" data-field-error="account_name">${this.accNameErr}</div>`:d}</div>`}renderStep6(){const t=this.tariff(),e=this.cust(),s=this.sampleKwh(),r=t?this.exOf(t):null,i=this.tokens.map(p=>p.t==="m"?this.meters.find(f=>f.id===p.id)?.name??"":p.t==="n"?p.v+(p.pct?"%":""):p.v==="*"?"×":p.v==="-"?"−":p.v).join(" ").replace(/\( /g,"(").replace(/ \)/g,")"),o=this.settings?.payment_terms,l=this.lastPeriod(),h=r&&t?t.current?.price_mode==="inc_vat"?It(s*r.inc):It(It(s*r.ex)+It(It(s*r.ex)*r.vat)):0,u=(p,f,$,_,k,ut=!1)=>n`<label class="li ${_?"sel":""} ${ut?"dis":""}"><input type="radio" name=${p} data-opt=${f} .checked=${_} ?disabled=${ut} @change=${k} /><span class="ind"></span><div class="grow t1">${$}</div></label>`;return n`<dl class="kv" data-summary><dt>${a("מונים")}</dt><dd>${this.chosen().map(p=>mt(p).primary).join(", ")}</dd><dt>${a("נוסחה")}</dt><dd>${i}</dd>
        <dt>${a("מחיר")}</dt><dd>${t?n`${t.name}, ${t.kind==="tou"?a("לפי שעות"):b(J(t.current?.price??0)+" ₪")} ${t.current?.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ")}, ${a("מע״מ")} ${b(this.vat?.current?.rate_percent??"")}%`:""}</dd>
        <dt>${a("תקופה")}</dt><dd>${a("{period}, מה-{day} בחודש, החל מ-",{period:this.months===1?a("חודשית"):a("דו-חודשית"),day:this.anchorDay})}${b(C(this.firstStart))}</dd>
        <dt>${a("לקוח")}</dt><dd>${e.name}, ${a("מספר")} ${b(e.number)}</dd><dt>${a("שם החשבון")}</dt><dd>${this.accName}</dd>
        <dt>${a("תנאי תשלום")}</dt><dd data-payment>${o?o.mode==="net_days"?n`${wi(o.days,a("ימים מיום ההפקה"),b)}`:n`${a("ב-")}${b(o.day_of_month)} ${a("בחודש")}`:"-"} <a class="lnk" href=${I.settings("business")}>${a("שינוי בהגדרות")}</a></dd></dl>
      ${s?n`<div class="card soft"><div class="hd"><b class="h3">${a("לפי הנתונים של התקופה האחרונה")}</b></div><div class="row"><span style="font-size:var(--sw-fs-2xl);font-weight:700">${b(O(s))}</span><span class="mut">${a("קוט״ש")}</span><span class="sp"></span>${t?.kind==="tou"?n`<span class="mut">${a("הסכום לפי שעות הצריכה")}</span>`:n`<span style="font-size:var(--sw-fs-2xl);font-weight:700">${b(O(h)+" ₪")}</span>`}</div></div>`:d}
      <div class="fld"><span class="lbl">${a("יצירה אוטומטית בסוף כל תקופה")}</span><div class="list" role="radiogroup" aria-label=${a("יצירה אוטומטית")}>
        ${["draft","issue","off"].map(p=>u("auto",p,dr[p],this.auto===p,()=>this.auto=p))}</div>
        ${this.auto==="issue"?z("warn",a("החיוב יונפק ויקבל מספר בלי בדיקה שלך. אפשר לבטל או לתקן אחר כך.")):d}</div>
      ${this.edit?d:n`<div class="fld"><span class="lbl">${a("אחרי השמירה")}</span><div class="list" role="radiogroup" aria-label=${a("אחרי השמירה")}>
        ${u("after","draft",l?a("שמירה והפקת טיוטה ל{period}",{period:this.months===1?Ss(l.to):jt(l.from,l.to)}):a("שמירה והפקת טיוטה (אין עדיין תקופה שהסתיימה)"),this.afterSave==="draft"&&!!l,()=>this.afterSave="draft",!l)}
        ${u("after","none",a("שמירה בלבד"),this.afterSave==="none"||!l,()=>this.afterSave="none")}</div></div>`}
      ${this.saveErr?z("err",this.saveErr):d}`}async saveTariff(){const t=this.tf,e={};if(t.name.trim()||(e.name=a("צריך לתת שם לתעריף")),Number(t.price)>0||(e.price=a("המחיר חייב להיות מספר גדול מאפס")),at(t.from)||(e.from=a("צריך לבחור תאריך")),Object.keys(e).length){this.tf={...t,err:e};return}this.tf={...t,busy:!0,error:"",err:{}};try{const s=await w().createTariff({name:t.name.trim(),price:t.price,price_mode:t.mode,effective_from:t.from});this.tariffs=[...this.tariffs,s],this.tariffId=s.id,this.tariffOpen=!1,this.tf={...this.tf,name:"",price:"",busy:!1}}catch(s){this.tf={...this.tf,busy:!1,error:L(s),err:ve(s)}}}renderTariffDialog(){const t=this.tf,e=(s,r)=>this.tf={...this.tf,[s]:r,err:{...this.tf.err,[s]:""}};return n`<elec-dialog heading=${a("תעריף חדש")} ?open=${this.tariffOpen} data-tariff-dialog @close=${()=>this.tariffOpen=!1}>
      <div class="form">
        <sw-field class="fld wide" label=${a("שם התעריף")}><input id="tn" class="${t.err.name?"err":""}" aria-invalid=${t.err.name?"true":"false"} data-tariff-name .value=${t.name} @input=${s=>e("name",s.target.value)} />${t.err.name?n`<div class="msg" role="alert" slot="message">${t.err.name}</div>`:d}</sw-field>
        <sw-field class="fld" label=${a("מחיר לקוט״ש")} unit="₪"><input id="tp" class="ltr ${t.err.price?"err":""}" aria-invalid=${t.err.price?"true":"false"} data-tariff-price inputmode="decimal" .value=${t.price} @input=${s=>e("price",s.target.value)} />${t.err.price?n`<div class="msg" role="alert" slot="message">${t.err.price}</div>`:d}</sw-field>
        <div class="fld"><span class="lbl">${a("המחיר שהוזן")}</span><sw-segmented label=${a("סוג מחיר")} value=${t.mode} @change=${s=>this.tf={...t,mode:s.detail.value}}
        .options=${[{value:"ex_vat",label:a("לפני מע״מ"),attrs:{"data-tariff-mode":"ex_vat"}},{value:"inc_vat",label:a("כולל מע״מ"),attrs:{"data-tariff-mode":"inc_vat"}}]}></sw-segmented></div>
        <sw-field class="fld" label=${a("בתוקף מתאריך")}><input id="tf" type="date" lang=${Ct()} class="ltr ${t.err.from?"err":""}" aria-invalid=${t.err.from?"true":"false"} data-tariff-from .value=${t.from} @change=${s=>e("from",s.target.value)} />${t.err.from?n`<div class="msg" role="alert" slot="message">${t.err.from}</div>`:d}</sw-field>
      </div>
      ${t.error?z("err",t.error):d}
      <sw-button variant="primary" slot="actions" data-tariff-save ?disabled=${t.busy} @click=${()=>void this.saveTariff()}>${a("שמירה")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.tariffOpen=!1}>${a("ביטול")}</sw-button>
    </elec-dialog>`}render(){if(!F().manage)return n`<div class="page" data-elec="wizard" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לניהול חשבונות"))}</div>`;if(this.loadSt==="loading")return n`<div class="page" data-elec="wizard" data-state="loading">${_t(5)}</div>`;if(this.loadSt==="error")return n`<div class="page" data-elec="wizard" data-state="error">${P("error","warning",a("לא ניתן לטעון את האשף"),{label:a("נסה שוב"),run:()=>void this.init()})}</div>`;const e=this.step,s=[this.renderStep1,this.renderStep2,this.renderStep3,this.renderStep4,this.renderStep5,this.renderStep6][e-1].call(this),r=this.canNext();return n`<div class="page" data-elec="wizard" data-state="ready" data-step=${e}>
      <div class="row"><a class="btn ghost sm" href=${this.edit?I.account(this.accountId):I.accounts()} data-back>${this.edit?a("→ לחשבון"):a("→ חשבונות")}</a><b class="h2">${this.edit?a("עריכת חשבון"):a("חשבון חדש")}</b></div>
      <div class="wiz">
        <nav class="card steps" aria-label=${a("שלבי האשף")}>${fs.map((i,o)=>n`<button type="button" data-step-btn=${o+1} class="${o+1===e?"on":o+1<e?"done":""}" aria-current=${o+1===e?"step":"false"} ?disabled=${o+1>this.reached} @click=${()=>this.goStep(o+1)}><span class="n">${o+1<e?"✓":o+1}</span>${i}</button>`)}</nav>
        <div class="card col" style="gap:14px">
          <div class="pstep"><b>${a("שלב {n} מתוך 6",{n:e})}</b><span class="mut">${fs[e-1]}</span><div class="bar"><i style="inline-size:${e/6*100}%"></i></div></div>
          <b class="h2 hide-phone" data-step-title>${fs[e-1]}</b>
          ${s}
          <div class="wfoot">${e>1?n`<sw-button data-prev @click=${()=>this.step=e-1}>${a("הקודם")}</sw-button>`:n`<span></span>`}
            ${e<6?n`<sw-button variant="primary" data-next ?disabled=${!r} @click=${()=>this.next()}>${a("הבא")}</sw-button>`:n`<sw-button variant="primary" data-save ?disabled=${this.saving||!this.accName.trim()} @click=${()=>void this.save()}>${this.edit?a("שמירת שינויים"):this.afterSave==="draft"&&this.draftPossible()?a("שמירה והפקת טיוטה"):a("שמירה")}</sw-button>`}</div>
        </div>
      </div>
      ${this.renderTariffDialog()}${this.renderNumberDialog()}
    </div>`}};S([y()],M.prototype,"accountId",2);S([c()],M.prototype,"loadSt",2);S([c()],M.prototype,"step",2);S([c()],M.prototype,"reached",2);S([c()],M.prototype,"meters",2);S([c()],M.prototype,"tariffs",2);S([c()],M.prototype,"vat",2);S([c()],M.prototype,"settings",2);S([c()],M.prototype,"customers",2);S([c()],M.prototype,"nextNo",2);S([c()],M.prototype,"meterIds",2);S([c()],M.prototype,"tokens",2);S([c()],M.prototype,"formulaValid",2);S([c()],M.prototype,"formulaChecked",2);S([c()],M.prototype,"tariffId",2);S([c()],M.prototype,"tariffOpen",2);S([c()],M.prototype,"tf",2);S([c()],M.prototype,"months",2);S([c()],M.prototype,"anchorDay",2);S([c()],M.prototype,"anchorMonth",2);S([c()],M.prototype,"firstStart",2);S([c()],M.prototype,"custMode",2);S([c()],M.prototype,"custQ",2);S([c()],M.prototype,"existingId",2);S([c()],M.prototype,"nc",2);S([c()],M.prototype,"ncErr",2);S([c()],M.prototype,"accName",2);S([c()],M.prototype,"accNameErr",2);S([c()],M.prototype,"auto",2);S([c()],M.prototype,"afterSave",2);S([c()],M.prototype,"saving",2);S([c()],M.prototype,"saveErr",2);S([c()],M.prototype,"sampleResult",2);S([c()],M.prototype,"numOpen",2);S([c()],M.prototype,"numVal",2);S([c()],M.prototype,"numPct",2);S([c()],M.prototype,"numErr",2);M=S([A("elec-account-wizard")],M);var nn=Object.defineProperty,on=Object.getOwnPropertyDescriptor,we=(t,e,s,r)=>{for(var i=r>1?void 0:r?on(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&nn(e,s,i),i};let de=class extends vt{constructor(){super(...arguments),this.st="loading",this.all=[],this.filter="",this.month="",this.q=""}connectedCallback(){super.connectedCallback(),F().bills&&this.load()}async load(){this.st="loading";try{this.all=(await w().listBills()).items,this.st=this.all.length?"ready":"empty"}catch{this.st="error"}}render(){if(!F().bills)return n`<div class="page" data-elec="bills" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לחיובים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="bills" data-state="loading">${_t(7)}</div>`;if(this.st==="error")return n`<div class="page" data-elec="bills" data-state="error">${P("error","warning",a("לא ניתן לטעון את החיובים"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;if(this.st==="empty")return n`<div class="page" data-elec="bills" data-state="empty">${P("empty","bolt",a("אין חיובים עדיין"),{label:a("לחשבונות"),primary:!0,run:()=>kt(B.accounts())})}</div>`;const t=i=>this.all.filter(o=>o.state===i).length,e=[...new Set(this.all.map(i=>i.period.to.slice(0,7)))].sort().reverse(),s=this.q.trim(),r=this.all.filter(i=>(!this.filter||i.state===this.filter)&&(!this.month||i.period.to.startsWith(this.month))&&(!s||(i.number??"").includes(s)||i.customer.name.includes(s)||i.account_name.includes(s)));return n`<div class="page" data-elec="bills" data-state=${r.length?"ready":"filtered-empty"}>
      <div class="row">
        <sw-segmented label=${a("סינון לפי מצב")} data-state-filter value=${this.filter} @change=${i=>this.filter=i.detail.value}
          .options=${[{value:"",label:a("הכול"),count:b(this.all.length),attrs:{"data-filter":""}},...cr.map(i=>({value:i,label:hr[i],count:b(t(i)),attrs:{"data-filter":i}}))]}></sw-segmented>
        <span class="sp"></span>
        <select data-month aria-label=${a("חודש")} style="inline-size:auto" @change=${i=>this.month=i.target.value}><option value="">${a("כל החודשים")}</option>${e.map(i=>n`<option value=${i} ?selected=${i===this.month}>${Ss(`${i}-01`)}</option>`)}</select>
        <input type="search" data-search aria-label=${a("חיפוש מספר או לקוח")} placeholder=${a("חיפוש מספר או לקוח")} .value=${this.q} @input=${i=>this.q=i.target.value} />
      </div>
      ${r.length?Ws(r,{phone:this.phone}):P("empty","search",a("לא נמצאו חיובים"))}
    </div>`}};we([c()],de.prototype,"st",2);we([c()],de.prototype,"all",2);we([c()],de.prototype,"filter",2);we([c()],de.prototype,"month",2);we([c()],de.prototype,"q",2);de=we([A("elec-bills-list")],de);var ln=Object.defineProperty,dn=Object.getOwnPropertyDescriptor,ye=(t,e,s,r)=>{for(var i=r>1?void 0:r?dn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&ln(e,s,i),i};const nt=t=>n`<span class="n">${t}</span>`;let Yt=class extends Nt{constructor(){super(...arguments),this.snapshot=null,this.watermark="",this.logo="",this.hash="",this.zoom=1}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(t=>{const e=t[0].contentRect.width-(t[0].contentRect.width<520?16:40),s=Math.max(.3,Math.min(1,e/794));Math.abs(s-this.zoom)>.005&&(this.zoom=s)}),this.ro.observe(this)}disconnectedCallback(){super.disconnectedCallback(),this.ro?.disconnect()}render(){const t=this.snapshot;if(!t)return d;const e=t.business,s=t.totals.total,r=t.bill.due_date??t.bill.expected_due_date,i=t.lines.length>1,o=new Set(t.lines.map($=>`${$.from}|${$.to}`)).size,l=$=>$==="interpolated"||$==="carried",h=t.meters.filter($=>l($.start.kind)||$.end.kind!=="reading"&&$.end.reading_kwh!==null),u=t.history.previous.filter($=>$.kwh!==null),p=u.length?u[u.length-1].kwh:null,f=this.watermark;return n`<div class="wrap" data-elec-paper>
      <div class="box" style="zoom:${this.zoom}">
        <div class="paper" style="--acc:${e.accent_color||"#2767ed"}">
          ${f?n`<div class="wm ${f==="בוטל"?"void":""}" data-watermark>${f}</div>`:d}
          <div class="ph">
            <div>
              <h1>${t.doc.title_he}</h1>
              <div class="sub">${t.doc.subtitle_he}</div>
              <div style="margin-block-start:12px">
                <b>מספר:</b> ${nt(t.bill.number??"-")}${t.bill.replaces?n` <span class="sub">(מחליף את ${nt(t.bill.replaces.number)})</span>`:d}<br />
                <b>תאריך הפקה:</b> ${nt(C(t.bill.issue_date??"")||"-")}
              </div>
            </div>
            <div class="biz">
              <div class="info">
                <b>${e.name}</b><br />
                <span class="sub">${e.registration_no?n`ח.פ. ${nt(e.registration_no)}<br />`:d}${e.address}<br />${e.phone?nt(e.phone):d}${e.phone&&e.email?" · ":""}${e.email?nt(e.email):d}</span>
              </div>
              <div class="logo">${this.logo?n`<img src=${this.logo} alt="" />`:(e.name||"A").slice(0,2)}</div>
            </div>
          </div>
          <div class="two">
            <div class="bx"><b>לכבוד</b><br />${t.customer.name}<br />${t.customer.address}<br />מספר לקוח: ${nt(t.customer.customer_number)}<br />חשבון: ${t.account.name}</div>
            <div class="bx">
              <b>תקופת החיוב</b><br />מתאריך ${nt(C(t.period.from))} עד תאריך ${nt(C(t.period.to))} (${As("{n} ימים",{n:t.period.days})})<br />תעריף: ${t.account.tariff.name}<br />לתשלום עד: ${nt(C(r??""))}
            </div>
          </div>
          <div class="big"><span>סה״כ לתשלום</span><b class="n">${O(s)} ₪</b></div>
          <table>
            <thead><tr><th>מונה</th><th class="r">קריאה בתחילת התקופה</th><th class="r">קריאה בסוף התקופה</th><th class="r">צריכה (קוט״ש)</th><th class="r">חלק</th><th class="r">לחיוב (קוט״ש)</th></tr></thead>
            <tbody>
              ${t.meters.map($=>n`<tr data-meter=${$.meter_id}><td>${$.name}</td><td class="r" data-start-kind=${$.start.kind}>${oe($.start.reading_kwh)}</td><td class="r">${oe($.end.reading_kwh)}</td><td class="r">${O($.consumption_kwh)}</td><td class="r">${pr(Number($.coefficient))}</td><td class="r">${O($.contribution_kwh)}</td></tr>`)}
            </tbody>
          </table>
          <div class="note">נוסחת החשבון: ${t.account.formula.sentence_he}</div>
          ${h.map($=>{const _=$.end.kind!=="reading"&&$.end.reading_kwh!==null,k=l($.start.kind);return n`<div class="note">${$.name}: ${_?n`קריאת סוף התקופה ב-${nt(qa($.end.at,t.period.timezone))}`:""}${k&&_?"; ":""}${k?n`קריאת תחילת התקופה לפי ${Ha($.start.kind)}`:""}.</div>`})}
          <table>
            <thead><tr><th>פירוט</th><th class="r">כמות</th><th class="r">מחיר ליחידה</th><th class="r">סכום (₪)</th></tr></thead>
            <tbody>
              ${t.lines.map($=>n`<tr data-line=${$.band?.id??"flat"}><td>צריכת חשמל${$.band?` - ${$.band.name_he}${$.season?` (${$.season.name_he})`:""}`:""}${($.band?o>1:i)?n` (${nt(C($.from))} - ${nt(C($.to))})`:d}</td><td class="r">${O($.kwh)} קוט״ש</td><td class="r">${J($.unit_price_ex_vat)} ₪</td><td class="r">${O($.amount_ex_vat)}</td></tr>`)}
              <tr><td>סה״כ לפני מע״מ</td><td></td><td></td><td class="r">${O(t.totals.amount_ex_vat)}</td></tr>
              <tr><td>מע״מ ${nt(t.totals.vat_breakdown[0]?.rate_percent??t.lines[0]?.vat_rate_percent??"")}%</td><td></td><td></td><td class="r">${O(t.totals.vat_amount)}</td></tr>
              <tr class="tot"><td>סה״כ לתשלום</td><td></td><td></td><td class="r">${O(s)} ₪</td></tr>
            </tbody>
          </table>
          <div class="note">
            ${t.totals.price_mode_note_he?n`${t.totals.price_mode_note_he}; המחיר לפני מע״מ מוצג מעוגל ל-4 ספרות. `:d}הקריאות הן קריאות מונה מצטברות שנמדדו בפועל; הצריכה של כל מונה היא קריאת הסוף פחות קריאת הפתיחה.${p?n` צריכה בתקופה הקודמת: ${nt(O(p))} קוט״ש.`:d}
          </div>
          ${t.notes.map($=>n`<div class="note" data-note=${$.code}>${$.text_he}</div>`)}
          ${e.footer_note?n`<div class="note"><b>הערות:</b> ${e.footer_note}</div>`:d}
          ${Vs(t.history)?n`<div class="sec">השוואת צריכה</div><elec-chart print .series=${t.history} table="visible" .height=${190}></elec-chart>`:d}
          <div class="spacer"></div>
          <div class="foot"><span>הופק ב-SmplWise Arx</span><span>עמוד 1 מתוך 1</span><span class="n">${this.hash}</span></div>
        </div>
      </div>
    </div>`}};Yt.styles=X`
    ${yi}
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
  `;ye([y({attribute:!1})],Yt.prototype,"snapshot",2);ye([y()],Yt.prototype,"watermark",2);ye([y()],Yt.prototype,"logo",2);ye([y()],Yt.prototype,"hash",2);ye([c()],Yt.prototype,"zoom",2);Yt=ye([A("elec-bill-paper")],Yt);const Se=t=>`energy/meters/${encodeURIComponent(t)}`,cn={log:t=>Ot(`${Se(t)}/manual-readings`),async addReading(t,e){const s=await ae(`${Se(t)}/manual-readings`,e);return{reading:s.reading,log:s.log??null}},undoReading:(t,e,s)=>ae(`${Se(t)}/manual-readings/${encodeURIComponent(e)}/undo`,s?{reason:s}:{}),async addCalibration(t,e){const s=await ae(`${Se(t)}/calibrations`,e);return{calibration:s.calibration,log:s.log??null}},undoCalibration:(t,e,s)=>ae(`${Se(t)}/calibrations/${encodeURIComponent(e)}/undo`,s?{reason:s}:{})},hn={kWh:1e3,Wh:1,MWh:1e6},Xe={open_gap:N("הקריאה השלימה את הפער מאז הדיווח האחרון. הצריכה עד הקריאה חולקה לפי זמן."),closed_gap:N("הקריאה חילקה מחדש את הצריכה בפער הדיווח. הסכום הכולל לא השתנה."),head_gap:N("הקריאה נקבעה כקריאת פתיחה לפני הקריאה הראשונה של המונה. הצריכה עד הקריאה הראשונה חולקה לפי זמן."),reported:N("המונה דיווח בזמן הזה. הקריאה נשמרה להשוואה בלבד."),outside_counter:N("הקריאה שונה מערך המונה במערכת. היא נשמרה להשוואה; לתיקון קבוע אפשר להגדיר כיול."),no_counter_data:N("אין במערכת קריאות סביב הזמן הזה. הקריאה נשמרה להשוואה בלבד."),counter_events:N("בזמן הזה היה איפוס או קפיצה במונה. הקריאה נשמרה להשוואה בלבד."),implausible:N("הקריאה גבוהה מהסביר להספק המרבי של המונה. היא נשמרה להשוואה בלבד."),billed:N("התקופה הזו כבר חויבה. הקריאה נשמרה להשוואה בלבד."),replacement_final:N("הקריאה הסופית של המונה שהוחלף. הצריכה מהדיווח האחרון עד ההחלפה נוספה לפי זמן."),replacement_kept:N("הקריאה הסופית של המונה שהוחלף נשמרה להשוואה בלבד. לא נוספה צריכה."),already_measured:N("הצריכה של הזמן הזה כבר נמדדה ונשמרה במערכת (הקריאות הגולמיות שלו כבר לא נשמרות). הקריאה נשמרת להשוואה בלבד ולא מוסיפה צריכה.")},ua=(t,e="")=>t in Xe?Xe[t]:e;function pn(t,e=0){const r={meter_id:t,items:[],calibrations:[],calibration:{factor:"1.0",offset_kwh:0,calibration_id:null,effective_date:null,identity:!0},suggestion:null,billed_until:"2026-09-30T21:00:00Z",first_calibration_date:"2026-10-01",undo_window_hours:24},i=(o,l,h,u,p,f,$={})=>({id:o,read_at:l,value_kwh:h,value_wh:Math.round(h*1e3),typed_value:String(h),typed_unit:"kWh",system_kwh:u,system_exact:u!=null,deviation_kwh:u==null?null:Math.round((h-u)*1e3)/1e3,effect:p,effect_reason:f,message:Xe[f],note:null,created_at:l,created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!1,undo_until:null,...$});return t==="m1"&&(r.items=[i("r2","2026-10-01T06:10:00Z",247215.6,245830.1,"record","reported"),i("r1","2026-09-01T06:05:00Z",230981,229712.4,"record","reported",{note:"קריאה בלוח הראשי"})],r.calibrations=[{id:"c1",effective_date:"2026-10-02",effective_from:"2026-10-01T21:00:00Z",factor:"1.0",offset_kwh:1385.5,anchor_reading_id:"r2",note:null,in_force:!0,created_at:"2026-10-01T06:20:00Z",created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!1,undo_until:null}],r.calibration={factor:"1.0",offset_kwh:1385.5,calibration_id:"c1",effective_date:"2026-10-02",identity:!1},r.suggestion={factor:"1.0073",from_reading_id:"r1",to_reading_id:"r2",anchor_reading_id:"r2"}),t==="m8"&&(r.items=[i("r3","2026-10-04T17:30:00Z",e||18131.4,null,"allocation","open_gap",{created_at:Tr,can_undo:!0,undo_until:"2026-10-05T18:49:00Z"})]),r}const vs=new Map,te=t=>new Promise(e=>setTimeout(()=>e(t),60)),ee=t=>JSON.parse(JSON.stringify(t));function Gt(t,e,s,r={}){throw new St(t,{code:e,user_message:s,retryable:!1,correlation_id:"demo",details:r})}const Ce=t=>(vs.has(t)||vs.set(t,pn(t)),vs.get(t)),un={log:t=>te(ee(Ce(t))),addReading(t,e){const s=Ce(t),r=Number(e.value)*hn[e.unit]/1e3;if(!Number.isFinite(r)||r<0)return Gt(422,"validation",N("הערך אינו מספר."),{fields:["value"]});if(Date.parse(e.read_at)>Date.now()+3e5)return Gt(422,"validation",N("זמן הקריאה בעתיד."),{fields:["read_at"]});const o=s.items.filter(p=>!p.voided_at).filter(p=>p.read_at<e.read_at).sort((p,f)=>p.read_at<f.read_at?1:-1)[0];if(o&&r<o.value_kwh)return Gt(422,"reading_not_monotonic",N("הקריאה נמוכה מקריאה ידנית קודמת של אותו מונה."),{fields:["value"]});const l=t==="m8"?null:1e3,h=l===null?"open_gap":"reported",u={id:e.dry_run?null:`r${Date.now()}`,read_at:e.read_at,value_kwh:r,value_wh:Math.round(r*1e3),typed_value:e.value,typed_unit:e.unit,system_kwh:l,system_exact:l!=null,deviation_kwh:l==null?null:Math.round((r-l)*1e3)/1e3,effect:l===null?"allocation":"record",effect_reason:h,message:Xe[h],note:e.note??null,created_at:new Date().toISOString(),created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!0,undo_until:new Date(Date.now()+864e5).toISOString()};return e.dry_run?te({reading:u,log:null}):(s.items=[u,...s.items].sort((p,f)=>p.read_at<f.read_at?1:-1),te({reading:ee(u),log:ee(s)}))},undoReading(t,e,s){const r=Ce(t),i=r.items.find(o=>o.id===e);return i?i.can_undo?(Object.assign(i,{voided_at:new Date().toISOString(),voided_by_name:"דנה",void_reason:s??null,can_undo:!1}),te(ee(r))):Gt(409,"undo_window_passed",N("עבר הזמן שבו אפשר לבטל את הקריאה (24 שעות).")):Gt(404,"not_found",N("הקריאה לא נמצאה."))},addCalibration(t,e){const s=Ce(t),r=Number(e.factor);if(!Number.isFinite(r)||r<.5||r>2)return Gt(422,"validation",N("המקדם חייב להיות בין 0.5 ל-2."),{fields:["factor"]});if(s.first_calibration_date&&e.effective_date<s.first_calibration_date)return Gt(409,"calibration_billed",N("התקופה הזו כבר חויבה. אפשר לכייל רק מ-{date} והלאה.",{date:s.first_calibration_date.split("-").reverse().join(".")}));const i=s.items.find(h=>h.id===e.anchor_reading_id),o=i&&i.system_kwh!=null?Math.round((i.value_kwh-r*i.system_kwh)*1e3)/1e3:Number(e.offset_kwh??0),l={id:e.dry_run?null:`c${Date.now()}`,effective_date:e.effective_date,effective_from:`${e.effective_date}T00:00:00Z`,factor:String(r),offset_kwh:o,anchor_reading_id:e.anchor_reading_id??null,note:e.note??null,in_force:!1,created_at:new Date().toISOString(),created_by_name:"דנה",voided_at:null,voided_by_name:null,void_reason:null,can_undo:!0,undo_until:new Date(Date.now()+864e5).toISOString()};return e.dry_run?te({calibration:l,log:null}):(s.calibrations=[l,...s.calibrations],te({calibration:ee(l),log:ee(s)}))},undoCalibration(t,e,s){const r=Ce(t),i=r.calibrations.find(o=>o.id===e);return i?(Object.assign(i,{voided_at:new Date().toISOString(),voided_by_name:"דנה",void_reason:s??null,can_undo:!1,in_force:!1}),te(ee(r))):Gt(404,"not_found",N("הכיול לא נמצא."))}},Le=()=>Ls()?cn:un,mn=t=>Le().log(t),Ze=(t,e)=>Le().addReading(t,e),fn=(t,e,s)=>Le().undoReading(t,e,s),ma=(t,e)=>Le().addCalibration(t,e),vn=(t,e,s)=>Le().undoCalibration(t,e,s);function Ge(t){const e=t.trim().replace(/[\s ]/g,"");let s=e;return/^\d{1,3}(,\d{3})+(\.\d+)?$/.test(e)?s=e.replace(/,/g,""):/^\d+,\d+$/.test(e)&&!/^\d{4,},\d{3}$/.test(e)&&(s=e.replace(",",".")),/^\d+(\.\d+)?$/.test(s)?s:null}function $n(t){const e=t.trim().replace(",",".");if(!/^\d+(\.\d{1,6})?$/.test(e))return null;const s=Number(e);return s>=.5&&s<=2?e:null}function bn(t){if(!t)return null;const e=new Date(t);return Number.isNaN(e.getTime())?null:e.toISOString()}function $s(t){const e=s=>String(s).padStart(2,"0");return`${t.getFullYear()}-${e(t.getMonth()+1)}-${e(t.getDate())}T${e(t.getHours())}:${e(t.getMinutes())}`}const gn={open_gap:N("השלימה פער"),closed_gap:N("חילקה פער"),head_gap:N("קריאת פתיחה"),reported:N("להשוואה"),outside_counter:N("להשוואה"),no_counter_data:N("להשוואה"),counter_events:N("להשוואה"),implausible:N("להשוואה"),billed:N("להשוואה"),replacement_final:N("קריאה סופית"),replacement_kept:N("קריאה סופית"),already_measured:N("להשוואה")};var wn=Object.defineProperty,yn=Object.getOwnPropertyDescriptor,st=(t,e,s,r)=>{for(var i=r>1?void 0:r?yn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&wn(e,s,i),i};const fa={email:a("דוא״ל"),hand:a("מסירה ידנית"),other:a("אחר")};let Z=class extends vt{constructor(){super(...arguments),this.billId="",this.st="loading",this.bill=null,this.events=[],this.dlg="",this.busy=!1,this.error="",this.pdfFail=null,this.reason="",this.reasonTouched=!1,this.date="",this.how="email",this.text="",this.openingMeter=null,this.openingInfo="",this.daily=!1,this.loaded="",this.loadSeq=0}willUpdate(t){t.has("billId")&&this.billId&&this.loaded!==this.billId&&(this.loaded=this.billId,this.load())}async load(){const t=++this.loadSeq,e=this.billId;this.st="loading",this.pdfFail=null;try{const[s,r]=await Promise.all([w().getBill(e),w().billEvents(e).catch(()=>[])]);if(t!==this.loadSeq)return;this.bill=s,this.events=r,this.st="ready"}catch(s){if(t!==this.loadSeq)return;this.error=L(s),this.st=Ye(s)==="forbidden"?"forbidden":"error"}}async refreshEvents(){this.events=await w().billEvents(this.billId).catch(()=>this.events)}open(t){this.dlg=t,this.error="",this.reason="",this.reasonTouched=!1,this.text="",this.date=yt(),this.how="email"}close(){this.dlg=""}async act(t,e){if(!this.busy){this.busy=!0,this.error="";try{const s=await t();s&&(this.bill=s),this.close(),await this.refreshEvents(),e?.(s)}catch(s){this.error=L(s)}finally{this.busy=!1}}}issue(){const t=this.bill;this.act(()=>w().issueBill(t),()=>{this.pdf("check")})}async pdf(t){const e=this.bill;this.pdfFail=null;try{const s=await w().fetchPdf(e.id);if(e.state!=="draft"&&e.pdf&&e.pdf.state!=="stored"&&(this.bill=await w().getBill(e.id).catch(()=>this.bill)),t==="check")return;const r=URL.createObjectURL(s);if(t==="view")window.open(r,"_blank","noopener");else{const i=document.createElement("a");i.href=r,i.download=`${e.number??`draft-${e.id}`}.pdf`,i.click()}window.setTimeout(()=>URL.revokeObjectURL(r),3e4)}catch(s){this.pdfFail={code:Ye(s),text:L(s)}}}btn(t,e){switch(t){case"issue":return n`<sw-button variant="primary" data-act="issue" @click=${()=>this.open("issue")}>${a("הנפקה")}</sw-button>`;case"sent":return n`<sw-button variant=${e.state==="issued"?"primary":"secondary"} data-act="sent" @click=${()=>this.open("sent")}>${a("סימון כנשלח")}</sw-button>`;case"paid":return n`<sw-button variant=${e.state==="sent"?"primary":"secondary"} data-act="paid" @click=${()=>this.open("paid")}>${a("סימון כשולם")}</sw-button>`;case"recalculate":return n`<sw-button data-act="recalculate" ?disabled=${this.busy} @click=${()=>void this.act(()=>w().recalcBill(e))}>${a("חישוב מחדש")}</sw-button>`;case"pdf":return e.state==="draft"?n`<sw-button data-act="pdf" @click=${()=>void this.pdf("view")}>${a("תצוגת PDF")}</sw-button>`:n`<sw-button data-act="pdf" @click=${()=>void this.pdf("download")}>${a("הורדת PDF")}</sw-button>`;case"correct":return n`<sw-button data-act="correct" @click=${()=>this.open("correct")}>${a("תיקון")}</sw-button>`;case"void":return n`<sw-button variant="danger" data-act="void" @click=${()=>this.open("void")}>${a("ביטול")}</sw-button>`;case"delete":return n`<sw-button variant="danger" data-act="delete" @click=${()=>this.open("delete")}>${a("מחיקת טיוטה")}</sw-button>`;default:return d}}render(){if(!F().bills)return n`<div class="page" data-elec="bill" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לחיובים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="bill" data-state="loading">${_t(4)}</div>`;if(this.st!=="ready"||!this.bill)return n`<div class="page" data-elec="bill" data-state=${this.st}><div class="row"><a class="btn ghost sm" href=${I.bills()}>${a("→ חיובים")}</a></div>${P(this.st==="forbidden"?"forbidden":"error",this.st==="forbidden"?"lock":"warning",this.error||a("לא ניתן לטעון את החיוב"),this.st==="error"?{label:a("נסה שוב"),run:()=>void this.load()}:void 0)}</div>`;const t=this.bill,e=t.snapshot,s=t.state==="draft"?"טיוטה":t.state==="void"?"בוטל":"",r=n`${t.actions.map(h=>this.btn(h,t))}`,i=t.notes??e.notes,o=t.state==="draft"?i.filter(h=>h.code==="meter_not_reporting"||h.code==="carried_in"):[],l=n`<div class="card"><div class="hd"><b class="h3">${a("פרטים")}</b></div><dl class="kv" data-bill-details>
        <dt>${a("חשבון")}</dt><dd><a data-content class="lnk" href=${I.account(t.account_id)}>${t.account_name}</a></dd><dt>${a("לקוח")}</dt><dd>${t.customer.name}</dd>
        <dt>${a("תקופה")}</dt><dd>${b(C(t.period.from))} - ${b(C(t.period.to))}</dd>
        ${t.issue_date?n`<dt>${a("הונפק")}</dt><dd>${b(C(t.issue_date))}</dd>`:d}${t.due_date?n`<dt>${a("לתשלום עד")}</dt><dd>${b(C(t.due_date))}</dd>`:d}
        ${t.sent?n`<dt>${a("נשלח")}</dt><dd><span class="num" data-sent-at>${C(t.sent.at,e.period.timezone)}</span> · ${fa[t.sent.how]}</dd>`:d}${t.paid?n`<dt>${a("שולם")}</dt><dd><span class="num" data-paid-at>${C(t.paid.at,e.period.timezone)}</span>${t.paid.reference?n` · ${b(t.paid.reference)}`:d}</dd>`:d}
        <dt>${a("מקור")}</dt><dd>${t.origin==="auto"?a("נוצר אוטומטית"):a("נוצר ידנית")}</dd></dl></div>
      ${this.openingCard(t)}
      ${this.touCard(e)}
      <div class="card"><div class="hd"><b class="h3">${a("יומן")}</b></div><div class="list" data-bill-log>${this.events.map(h=>n`<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="num mut" style="min-inline-size:112px">${qa(h.at,e.period.timezone)}</span><span>${h.text}</span></div>`)}</div></div>`;return n`<div class="page" data-elec="bill" data-state="ready" data-bill-state=${t.state} data-bill-id=${t.id}>
      <div class="row"><a class="btn ghost sm" href=${I.bills()} data-back>${a("→ חיובים")}</a></div>
      <div class="row"><b class="h2 num" data-bill-number>${t.number??a("טיוטה")}</b>${Bs(t.state)}
        ${t.replaces_bill_id&&e.bill.replaces?n`<span class="mut">${a("מחליף את")} <a class="lnk num" href=${I.bill(t.replaces_bill_id)}>${e.bill.replaces.number}</a></span>`:d}
        ${t.replaced_by_bill_id?n`<span class="mut">${a("הוחלף בחיוב")} <a class="lnk" href=${I.bill(t.replaced_by_bill_id)}>${a("המתוקן")}</a></span>`:d}
        <span class="sp"></span>${this.phone?d:r}</div>
      ${this.phone?n`<div class="row" data-actions>${r}</div>`:d}
      ${this.pdfNotice(t)}
      ${t.state==="void"&&t.void?z("err",n`<b>${a("בוטל:")}</b> ${t.void.reason}`):d}
      ${o.map(h=>z("warn",h.text??h.text_he))}
      <div class="cols side-l"><div style="min-inline-size:0"><elec-bill-paper .snapshot=${e} watermark=${s} .hash=${(t.snapshot_sha256??"").slice(0,12).replace(/(.{4})/g,"$1 ").trim()} .logo=${this.logoSrc()}></elec-bill-paper></div><div class="col">${l}</div></div>
      ${this.daily&&e.tou?this.dailyTable(e.tou):d}
      ${this.dialogs(t)}
    </div>`}openingCard(t){const e=t.snapshot.period.start_utc,s=t.snapshot.meters.filter(r=>r.start.kind==="first_reading"||r.start.kind==="none");return t.state!=="draft"||!e||!s.length||!F().manage?d:n`<div class="card" data-card="opening"><div class="hd"><b class="h3">${a("קריאת פתיחה")}</b></div>
      <div class="list">${s.map(r=>n`<div class="row" data-opening-meter=${r.meter_id} style="flex-wrap:nowrap"><div class="grow"><div class="b">${r.name}</div><div class="mut">${r.start.reading_kwh===null?oe(null):n`${b(oe(r.start.reading_kwh))} · ${Ha(r.start.kind)}`}</div></div>
        <sw-button size="sm" data-opening-enter @click=${()=>this.openOpening(r)}>${a("הזנה")}</sw-button></div>`)}</div></div>`}openOpening(t){this.open("opening"),this.openingMeter=t,this.openingInfo=""}async saveOpening(){const t=this.bill,e=this.openingMeter,s=Ge(this.text),r=t.snapshot.period.start_utc;if(!(!e||s===null||!r||this.busy)){this.busy=!0,this.error="";try{const i={read_at:r,value:s,unit:"kWh",note:this.reason.trim()||void 0},o=await Ze(e.meter_id,{...i,dry_run:!0});if(o.reading.effect!=="allocation"){this.openingInfo=ua(o.reading.effect_reason,o.reading.message);return}const l=await Ze(e.meter_id,i);if(l.reading.effect!=="allocation"){this.openingInfo=ua(l.reading.effect_reason,l.reading.message);return}this.bill=await w().recalcBill(t),this.close(),await this.refreshEvents()}catch(i){this.error=L(i)}finally{this.busy=!1}}}touCard(t){const e=t.tou;return e?n`<div class="card" data-card="tou"><div class="hd"><b class="h3">${a("לפי שעות")}</b><span class="sp"></span>
        <button type="button" class="btn ghost sm" data-tou-daily aria-expanded=${this.daily?"true":"false"} @click=${()=>this.daily=!this.daily}>${this.daily?a("הסתרת הפירוט היומי"):a("פירוט יומי")}</button></div>
      <sw-table bare static-rows class="t" data-tou-bands .columns=${this.bandColumns(e)} .rows=${e.by_band}
        .rowAttrs=${s=>({"data-band":s.band.id})}></sw-table>
      ${e.special_days.some(s=>s.kind!=="regular")?n`<div class="mut" style="margin-block-start:8px">${a("ימים מיוחדים:")} ${e.special_days.filter(s=>s.kind!=="regular").map(s=>`${C(s.date)} ${s.name_he}`).join(", ")}</div>`:d}</div>`:d}bandColumns(t){return[{key:"band",label:a("פס"),render:e=>n`<b>${Y("bands",e.band,t.names_en)}</b>`},{key:"hours",label:a("שעות"),kind:"num",render:e=>O(e.hours)},{key:"kwh",label:a("קוט״ש"),kind:"num",render:e=>O(e.kwh)},{key:"amount",label:a("לפני מע״מ"),kind:"num",render:e=>`${O(e.amount_ex_vat)} ₪`}]}dailyColumns(t,e){return[{key:"date",label:a("תאריך"),render:s=>n`<span class="num">${C(s.date)}</span>`},{key:"type",label:a("סוג יום"),render:s=>n`${t.names.day_types[s.day_type]!==void 0?Y("day_types",{id:s.day_type,name_he:t.names.day_types[s.day_type]},t.names_en):s.day_type}${s.special?n` <span class="chip" data-tone="info" data-nodot>${s.special.name_he}</span>`:d}`},...e.map(s=>({key:`band-${s}`,label:Y("bands",{id:s,name_he:t.names.bands[s]},t.names_en),kind:"num",render:r=>{const i=r.bands.find(o=>o.band===s);return i?O(i.kwh):""}})),{key:"total",label:a("סה״כ"),kind:"num",render:s=>n`<b>${O(s.kwh)}</b>`}]}dailyTable(t){const s=Object.keys(t.names.bands).filter(r=>t.daily.some(i=>i.bands.some(o=>o.band===r)));return n`<div class="card flush" data-tou-daily-table><div class="hd"><b class="h3">${a("פירוט יומי לפי שעות (קוט״ש)")}</b><span class="sp"></span><span class="mut">${a("לעיון; כל ערך מעוגל בנפרד")}</span></div>
      <sw-table bare static-rows class="t" .columns=${this.dailyColumns(t,s)} .rows=${t.daily}
        .rowAttrs=${r=>({"data-day":String(r.date)})}></sw-table></div>`}pdfNotice(t){const e=t.pdf?.state,s=t.pdf?.error_code||"pdf_render_failed",r=this.pdfFail??(e==="failed"?{code:s,text:us[s]??us.pdf_render_failed}:e==="unavailable"?{code:"pdf_unavailable",text:us.pdf_unavailable}:null);if(!r)return d;const i=ur.includes(r.code),o=r.code==="pdf_unavailable"?"unavailable":"failed";return n`<div class="alert ${i?"err":"warn"}" role="alert" data-pdf-error data-pdf-state=${o} data-pdf-code=${r.code}><span class="x" aria-hidden="true">!</span><div>${r.text}</div>${i?n`<sw-button size="sm" data-pdf-retry @click=${()=>void this.pdf(t.state==="draft"?"view":"download")}>${a("הפקת PDF מחדש")}</sw-button>`:d}</div>`}logoSrc(){const t=this.bill.snapshot.business.logo;return t?w().logoUrl(t.sha256):""}dialogs(t){const e=this.error?z("err",this.error):d,s=(o=a("ביטול"))=>n`<sw-button slot="actions" @click=${()=>this.close()}>${o}</sw-button>`,r=`${mr(t.number??"")}-${t.revision+1}`,i=!this.reason.trim();return n`
      <elec-dialog heading=${a("הנפקת חיוב")} ?open=${this.dlg==="issue"} data-dialog="issue" @close=${()=>this.close()}>
        <div>${a("החיוב יקבל מספר. אחרי ההנפקה אי אפשר לערוך אותו, רק לבטל או לתקן.")}</div>
        <dl class="kv"><dt>${a("חשבון")}</dt><dd>${t.account_name}</dd><dt>${a("תקופה")}</dt><dd>${b(jt(t.period.from,t.period.to))}</dd><dt>${a("סה״כ לתשלום")}</dt><dd>${b(qs(t.total))}</dd></dl>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>this.issue()}>${a("הנפקה")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("ביטול חיוב {no}",{no:t.number??""})} ?open=${this.dlg==="void"} data-dialog="void" @close=${()=>this.close()}>
        <div>${a("החיוב יישאר ברשימה במצב בוטל. המספר לא ישמש שוב.")}</div>
        <div class="fld"><label for="vr">${a("סיבת הביטול")}</label>
          <textarea id="vr" data-reason class="${i&&this.reasonTouched?"err":""}" aria-required="true" placeholder=${a("חובה")} .value=${this.reason} @input=${o=>{this.reason=o.target.value,this.reasonTouched=!0}} @blur=${()=>this.reasonTouched=!0}></textarea>
          ${i&&this.reasonTouched?n`<div class="msg" role="alert" data-reason-error>${a("צריך לכתוב סיבה")}</div>`:d}</div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy||i} @click=${()=>void this.act(()=>w().voidBill(t.id,this.reason))}>${a("ביטול החיוב")}</sw-button>${s(a("חזרה"))}
      </elec-dialog>
      <elec-dialog heading=${a("תיקון חיוב")} ?open=${this.dlg==="correct"} data-dialog="correct" @close=${()=>this.close()}>
        <div>${a("תיווצר טיוטה מתוקנת")}${t.number?n` ${a("עם המספר")} <b class="num">${r}</b>`:""}. ${a("כשהיא תונפק, החיוב")} ${b(t.number??"")} ${a("יבוטל אוטומטית.")}</div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(async()=>{const o=await w().correctBill(t.id);kt(B.bill(o.id)),this.billId=o.id})}>${a("יצירת טיוטה מתוקנת")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("סימון כנשלח")} ?open=${this.dlg==="sent"} data-dialog="sent" @close=${()=>this.close()}>
        <div class="form">
          <div class="fld"><label for="sd">${a("תאריך משלוח")}</label><input id="sd" type="date" lang=${Ct()} class="ltr ${at(this.date)?"":"err"}" data-date .value=${this.date} @change=${o=>this.date=o.target.value} /></div>
          <div class="fld"><span class="lbl">${a("אופן משלוח")}</span><sw-segmented label=${a("אופן משלוח")} value=${this.how} @change=${o=>this.how=o.detail.value}
        .options=${["email","hand","other"].map(o=>({value:o,label:fa[o],attrs:{"data-how":o}}))}></sw-segmented></div>
        </div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!at(this.date)} @click=${()=>void this.act(()=>w().markSent(t.id,{at:this.date,how:this.how,note:"",row_version:t.row_version}))}>${a("שמירה")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("סימון כשולם")} ?open=${this.dlg==="paid"} data-dialog="paid" @close=${()=>this.close()}>
        <div class="form">
          <div class="fld"><label for="pd">${a("תאריך תשלום")}</label><input id="pd" type="date" lang=${Ct()} class="ltr ${at(this.date)?"":"err"}" data-date .value=${this.date} @change=${o=>this.date=o.target.value} /></div>
          <div class="fld"><label for="pr">${a("אסמכתה (לא חובה)")}</label><input id="pr" class="ltr" data-reference placeholder=${a("לא חובה")} .value=${this.text} @input=${o=>this.text=o.target.value} /></div>
        </div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||!at(this.date)} @click=${()=>void this.act(()=>w().markPaid(t.id,{at:this.date,reference:this.text.trim(),row_version:t.row_version}))}>${a("שמירה")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("קריאת פתיחה - {name}",{name:this.openingMeter?.name??""})} ?open=${this.dlg==="opening"} data-dialog="opening" @close=${()=>this.close()}>
        <div>${a("מה הראה המונה ב-")}${b(C(t.period.from))} ${a("בשעה 00:00. הצריכה מאז ועד הקריאה הראשונה שנקלטה תתווסף לחיוב.")}
          ${a("אם חלק מהזמן הזה כבר נמדד במערכת, תתווסף רק הצריכה שלפני המדידה הראשונה; אם הוא כולו נמדד, לא תתווסף צריכה והקריאה לא תישמר.")}</div>
        <div class="form">
          <div class="fld"><label for="ov">${a("קריאה (קוט״ש)")}</label><input id="ov" class="ltr ${this.text&&Ge(this.text)===null?"err":""}" inputmode="decimal" data-opening-value .value=${this.text} @input=${o=>this.text=o.target.value} /></div>
          <div class="fld"><label for="on">${a("הערה (לא חובה)")}</label><input id="on" data-opening-note placeholder=${a("לא חובה")} .value=${this.reason} @input=${o=>this.reason=o.target.value} /></div>
        </div>${this.openingInfo?z("warn",this.openingInfo):d}${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy||Ge(this.text)===null} @click=${()=>void this.saveOpening()}>${a("שמירה וחישוב מחדש")}</sw-button>${s()}
      </elec-dialog>
      <elec-dialog heading=${a("מחיקת טיוטה")} ?open=${this.dlg==="delete"} data-dialog="delete" @close=${()=>this.close()}>
        <div>${a("הטיוטה תימחק. אפשר ליצור אחרת מעמוד החשבון.")}</div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(async()=>{await w().deleteDraft(t),kt(B.bills())})}>${a("מחיקה")}</sw-button>${s()}
      </elec-dialog>`}};st([y()],Z.prototype,"billId",2);st([c()],Z.prototype,"st",2);st([c()],Z.prototype,"bill",2);st([c()],Z.prototype,"events",2);st([c()],Z.prototype,"dlg",2);st([c()],Z.prototype,"busy",2);st([c()],Z.prototype,"error",2);st([c()],Z.prototype,"pdfFail",2);st([c()],Z.prototype,"reason",2);st([c()],Z.prototype,"reasonTouched",2);st([c()],Z.prototype,"date",2);st([c()],Z.prototype,"how",2);st([c()],Z.prototype,"text",2);st([c()],Z.prototype,"openingMeter",2);st([c()],Z.prototype,"openingInfo",2);st([c()],Z.prototype,"daily",2);Z=st([A("elec-bill-page")],Z);var _n=Object.defineProperty,kn=Object.getOwnPropertyDescriptor,gt=(t,e,s,r)=>{for(var i=r>1?void 0:r?kn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&_n(e,s,i),i};let lt=class extends vt{constructor(){super(...arguments),this.live=new rs(this),this.segments=[],this.params=new URLSearchParams,this.st="loading",this.list=[],this.q="",this.card=null,this.cardSt="loading",this.form=ia(),this.errs={},this.busy=!1,this.error="",this.confirmDel=!1,this.shown="",this.numSeq=0}connectedCallback(){super.connectedCallback(),F().bills&&this.loadList()}willUpdate(t){if(!t.has("segments"))return;const e=this.segments[0]??"";if(e!==this.shown)if(this.shown=e,this.error="",this.errs={},this.confirmDel=!1,!e)this.card=null;else if(e==="new"){this.card=null,this.cardSt="ready",this.form=ia();const s=++this.numSeq;w().nextCustomerNumber().then(r=>this.form=fr(this.form,r,this.shown==="new"&&s===this.numSeq)).catch(()=>{})}else this.loadCard(e)}async loadList(){this.st="loading";try{this.list=await w().listCustomers(),this.st=this.list.length?"ready":"empty"}catch{this.st="error"}}async loadCard(t){this.cardSt="loading";try{const e=await w().getCustomer(t);this.card=e,this.form=vr(e),this.cardSt="ready"}catch{this.cardSt="error"}}close(){kt(B.customers())}validate(){const t={name:a("צריך לכתוב שם ללקוח"),email:a("כתובת דוא״ל לא תקינה"),customer_number:a("מספר לקוח הוא ספרות בלבד")},e={};for(const s of $r(this.form,{numberRequired:!0}))e[s]=t[s];return this.errs=e,!Object.keys(e).length}async save(){if(!(this.busy||!this.validate())){this.busy=!0,this.error="";try{if(this.card)this.card=await w().updateCustomer(this.card.id,this.card.revision,ra(this.form,this.card));else{const t=await w().createCustomer(ra(this.form));await this.loadList(),kt(B.customer(t.id));return}await this.loadList()}catch(t){const e=ve(t);Object.keys(e).length?this.errs=e:this.error=L(t)}finally{this.busy=!1}}}async removeCustomer(){if(!(!this.card||this.busy)){this.busy=!0;try{await w().deleteCustomer(this.card.id,this.card.revision),this.confirmDel=!1,await this.loadList(),this.close()}catch(t){this.confirmDel=!1,this.error=L(t)}finally{this.busy=!1}}}field(t,e,s={}){return br(t,{idPrefix:"f-",label:e,value:this.form[t],error:this.errs[t],readonly:s.ro||!F().manage,wide:s.wide,ltr:s.ltr,area:s.area,placeholder:s.ph??"",onInput:r=>{this.form={...this.form,[t]:r},!s.area&&this.errs[t]&&(this.errs={...this.errs,[t]:""})}})}renderCard(){const t=F(),e=this.card;return n`<sw-sheet open wide solid .heading=${e?a("כרטיס לקוח"):a("לקוח חדש")} data-customer-card @close=${()=>this.close()}>
        <div class="col" style="gap:14px">
        ${this.cardSt==="loading"?_t(4):this.cardSt==="error"?P("error","warning",a("לא ניתן לטעון את הלקוח"),{label:a("נסה שוב"),run:()=>void this.loadCard(this.segments[0])}):n`
          <div class="form">${this.field("name",a("שם הלקוח"),{wide:!0})}${this.field("customer_number",a("מספר לקוח"),{ltr:!0})}${this.field("tax_id",a("ח.פ. / ע.מ. (לא חובה)"),{ltr:!0,ph:a("לא חובה")})}
            ${this.field("address",a("כתובת למשלוח החיוב"),{wide:!0})}${this.field("phone",a("טלפון"),{ltr:!0})}${this.field("email",a("דוא״ל"),{ltr:!0})}${this.field("notes",a("הערות"),{wide:!0,ph:a("לא חובה"),area:!0})}</div>
          ${e?n`<b class="h3">${a("חשבונות")}</b>
            <div class="list" data-customer-accounts>${(e.accounts??[]).map(s=>n`<a data-content class="li" href=${I.account(s.id)}><div class="grow"><div class="t1">${s.name}</div></div></a>`)}${e.accounts?.length?d:n`<div class="mut">${a("אין חשבונות ללקוח")}</div>`}</div>
            ${rt()?.customer(e.id)}
            ${e.bills?.length?n`<b class="h3">${a("חיובים אחרונים")}</b>${Ws(e.bills.slice(0,4),{phone:!0})}`:d}`:d}
          ${this.error?z("err",this.error):d}
          ${t.manage?n`<div class="row"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save()}>${a("שמירה")}</sw-button><span class="sp"></span>${e?n`<sw-button variant="danger" data-delete @click=${()=>this.confirmDel=!0}>${a("מחיקת לקוח")}</sw-button>`:d}</div>`:d}`}
        <elec-dialog heading=${a("מחיקת לקוח")} ?open=${this.confirmDel} data-dialog="delete-customer" @close=${()=>this.confirmDel=!1}>
          <div>${a("הלקוח יימחק. חיובים שהונפקו שומרים עותק של פרטיו.")}</div>
          <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.removeCustomer()}>${a("מחיקה")}</sw-button>
          <sw-button slot="actions" @click=${()=>this.confirmDel=!1}>${a("ביטול")}</sw-button>
        </elec-dialog>
        </div>
      </sw-sheet>`}render(){const t=F();if(!t.bills)return n`<div class="page" data-elec="customers" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה ללקוחות"))}</div>`;const e=this.list.filter(r=>gr(r,this.q));let s;return this.st==="loading"?s=_t(5):this.st==="error"?s=P("error","warning",a("לא ניתן לטעון את הלקוחות"),{label:a("נסה שוב"),run:()=>void this.loadList()}):this.st==="empty"?s=P("empty","user",a("אין לקוחות עדיין"),t.manage?{label:a("+ לקוח חדש"),primary:!0,run:()=>kt(`${B.customers()}/new`)}:void 0):e.length?s=n`<div class="grid-cards" data-elec-list>${e.map(r=>n`<div class="card" data-customer-row=${r.id}>
        <div class="row" style="flex-wrap:nowrap"><div class="chip c-acc nodot" style="inline-size:36px;block-size:36px;justify-content:center;padding:0" aria-hidden="true">${r.name.slice(0,2)}</div><div style="min-inline-size:0"><a class="rowlink h3" href=${I.customer(r.id)}>${r.name}</a><div class="mut">${a("מספר לקוח")} ${b(r.customer_number)}</div></div></div>
        <dl class="kv" style="margin-block-start:10px"><dt>${a("חשבונות")}</dt><dd>${r.account_count}</dd>${r.phone?n`<dt>${a("טלפון")}</dt><dd>${b(r.phone)}</dd>`:d}${r.email?n`<dt>${a("דוא״ל")}</dt><dd>${b(r.email)}</dd>`:d}</dl></div>`)}</div>`:s=P("empty","search",a("לא נמצאו לקוחות")),n`<div class="page" data-elec="customers" data-state=${this.st}>
      <div class="row"><input type="search" data-search aria-label=${a("חיפוש לקוח")} placeholder=${a("חיפוש לקוח")} .value=${this.q} @input=${r=>this.q=r.target.value} /><span class="sp"></span>
        ${t.manage?n`<a class="btn pri ${this.phone?"sm":""}" data-new-customer href=${`#${B.customers()}/new`}>${a("+ לקוח חדש")}</a>`:d}</div>
      ${s}
      ${this.segments[0]?this.renderCard():d}
    </div>`}};lt.styles=[Tt];gt([y({attribute:!1})],lt.prototype,"segments",2);gt([y({attribute:!1})],lt.prototype,"params",2);gt([c()],lt.prototype,"st",2);gt([c()],lt.prototype,"list",2);gt([c()],lt.prototype,"q",2);gt([c()],lt.prototype,"card",2);gt([c()],lt.prototype,"cardSt",2);gt([c()],lt.prototype,"form",2);gt([c()],lt.prototype,"errs",2);gt([c()],lt.prototype,"busy",2);gt([c()],lt.prototype,"error",2);gt([c()],lt.prototype,"confirmDel",2);lt=gt([A("elec-customers-page")],lt);var xn=Object.defineProperty,En=Object.getOwnPropertyDescriptor,_e=(t,e,s,r)=>{for(var i=r>1?void 0:r?En(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&xn(e,s,i),i};const va=Array.from({length:97},(t,e)=>wr(e*15)),$a=/^\d{2}-\d{2}$/;let Xt=class extends vt{constructor(){super(...arguments),this.definition=null,this.readonly=!1,this.errorPath="",this.priceMode="ex_vat",this.vatRate=null}emit(t){this.definition=t,this.dispatchEvent(new CustomEvent("tou-change",{detail:t,bubbles:!0,composed:!0}))}edit(t){if(!this.definition||this.readonly)return;const e=Ke(this.definition);t(e),this.emit(e)}bad(t){return this.errorPath&&(this.errorPath===t||this.errorPath.startsWith(t+"[")||this.errorPath.startsWith(t+"."))?"err-on":""}bandName(t){const e=this.definition?.bands.find(s=>s.id===t);return e?Y("bands",e):t}prices(t){return n`<div class="card" data-tou-prices>
      <div class="hd"><b class="h3">${a("מחירים לקוט״ש")}</b><span class="sp"></span><span class="hint">${this.priceMode==="inc_vat"?a("המחירים כוללים מע״מ"):a("המחירים לפני מע״מ")}</span></div>
      <sw-table bare static-rows class="t" .columns=${this.priceColumns(t)} .rows=${t.bands}
        .rowAttrs=${e=>({"data-tou-band":e.id})}></sw-table>
    </div>`}priceColumns(t){return[{key:"band",label:a("פס"),render:e=>n`<span part="tou-band"><span part="tou-swatch" style="background:${He(t,e.id)}"></span><b>${Y("bands",e)}</b>${e.id===t.default_band?n`<span class="mut">(${a("שאר השעות")})</span>`:d}</span>`},...t.seasons.map(e=>({key:`season-${e.id}`,label:Y("seasons",e),render:s=>this.priceCell(t,e,s)}))]}priceCell(t,e,s){const r=t.prices[e.id]?.[s.id]??"";if(!yr(t,e.id).includes(s.id)&&(r===""||r===null))return n`<span class="mut">-</span>`;const i=this.vatRate,o=Number(r),l=i!==null&&r!==""&&Number.isFinite(o)?this.priceMode==="ex_vat"?o*(1+i):o/(1+i):null,h=l!==null?`${this.priceMode==="ex_vat"?a("כולל מע״מ"):a("לפני מע״מ")} ${J(l)}`:"",u=!!this.bad(`prices.${e.id}.${s.id}`);return n`<sw-field part="field tou-price" unit="₪" hint=${h}><input class="ltr ${u?"err":""}" inputmode="decimal" aria-label=${a("{band} ב{season}",{band:Y("bands",s),season:Y("seasons",e)})}
      aria-invalid=${u?"true":"false"} data-tou-price=${`${e.id}:${s.id}`} .value=${r??""} ?disabled=${this.readonly}
      @input=${p=>this.edit(f=>{(f.prices[e.id]??={})[s.id]=p.target.value.trim()||null})} /></sw-field>`}dayRow(t,e,s,r,i){const o=t.schedule[e]?.[s]??[],l=t.bands.filter(f=>f.id!==t.default_band),h=i[e]?.[s]??[],u=(f,$)=>(Number($.slice(0,2))*60+Number($.slice(3))-(Number(f.slice(0,2))*60+Number(f.slice(3))))/1440*100,p=`schedule.${e}.${s}`;return n`<div class="b">${r}</div>
      <div class="day ${this.bad(p)}" data-tou-day=${`${e}:${s}`}>
        <div class="bar" role="img" aria-label=${`${r}: `+h.map(f=>`${f.from}-${f.to} ${this.bandName(f.band)}`).join(", ")}>${h.map(f=>n`<i style="inline-size:${u(f.from,f.to)}%;background:${He(t,f.band)}" title=${`${f.from}-${f.to} ${this.bandName(f.band)}`} data-cell=${f.band}></i>`)}</div>
        <div class="ticks" aria-hidden="true"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
        ${o.map((f,$)=>n`<div class="rng" data-tou-range=${`${e}:${s}:${$}`}>
          <select aria-label=${a("משעה")} ?disabled=${this.readonly} @change=${_=>this.edit(k=>{k.schedule[e][s][$][0]=_.target.value})}>${va.slice(0,96).map(_=>n`<option .selected=${_===f[0]} value=${_}>${_}</option>`)}</select>
          <span>${a("עד")}</span>
          <select aria-label=${a("עד שעה")} ?disabled=${this.readonly} @change=${_=>this.edit(k=>{k.schedule[e][s][$][1]=_.target.value})}>${va.slice(1).map(_=>n`<option .selected=${_===f[1]} value=${_}>${_}</option>`)}</select>
          <select aria-label=${a("פס")} ?disabled=${this.readonly} @change=${_=>this.edit(k=>{k.schedule[e][s][$][2]=_.target.value})}>${t.bands.map(_=>n`<option .selected=${_.id===f[2]} value=${_.id}>${Y("bands",_)}</option>`)}</select>
          ${this.readonly?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת טווח")} data-tou-remove @click=${()=>this.edit(_=>{_.schedule[e][s].splice($,1),_.schedule[e][s].length||delete _.schedule[e][s]})}></sw-button>`}
        </div>`)}
        ${this.readonly||!l.length?d:n`<div><sw-button variant="ghost" size="sm" data-tou-add=${`${e}:${s}`} @click=${()=>this.edit(f=>{((f.schedule[e]??={})[s]??=[]).push(["17:00","22:00",l[0].id])})}>${a("+ טווח שעות")}</sw-button></div>`}
      </div>`}hours(t){const e=_r(t),s=r=>r.ranges.map(([i,o])=>`${i.split("-").reverse().join(".")}-${o.split("-").reverse().join(".")}`).join(", ");return n`<div class="card" data-tou-hours>
      <div class="hd"><b class="h3">${a("שעות לפי עונה")}</b><span class="sp"></span>
        <span class="legend">${t.bands.map(r=>n`<span><i style="background:${He(t,r.id)}"></i>${Y("bands",r)}</span>`)}</span></div>
      <div class="col">${t.seasons.map(r=>n`<div class="season" data-tou-season=${r.id}>
        <div class="row"><b class="h3">${Y("seasons",r)}</b><span class="mut">${b(s(r))}</span></div>
        <div class="dt">${t.day_types.map(i=>this.dayRow(t,r.id,i.id,Y("day_types",i),e))}</div>
      </div>`)}</div>
      <div class="hint" style="margin-block-start:8px">${a("כל שעה שאינה בטווח שייכת ל{band}. השעות הן שעון מקומי; טווח שעובר את חצות (22:00 עד 06:00) נספר באותו תאריך.",{band:this.bandName(t.default_band)})}</div>
    </div>`}nameEn(t,e,s,r){const i=r??"",o=kr(i);return n`<div class="en">
      <input class="ltr ${o&&!this.bad(`${t}[${e}].name_en`)?"":"err"}" dir="ltr" lang="en" maxlength=${na} aria-label=${a("שם באנגלית")} placeholder=${a("שם באנגלית (רשות)")}
        data-tou-name-en=${`${t}:${s}`} .value=${i} ?disabled=${this.readonly} aria-invalid=${o?"false":"true"}
        @input=${l=>this.setNameEn(t,e,l.target.value)} />
      ${o?d:n`<span class="hint bad" data-tou-name-en-error>${a("שם באנגלית: אותיות לטיניות בלבד, עד {max} תווים.",{max:na})}</span>`}
    </div>`}setNameEn(t,e,s){this.edit(r=>{const i=r[t][e];i&&(s.trim()?i.name_en=s:delete i.name_en)})}structure(t){const e=this.readonly,s=(r,i,o,l)=>n`<select class="${this.bad(i)?"err":""}" ?disabled=${e} @change=${h=>this.edit(u=>o(u,h.target.value||null))}>
      ${l?n`<option value="" .selected=${r===null}>${a("ללא שינוי")}</option>`:d}${t.day_types.map(h=>n`<option value=${h.id} .selected=${h.id===r}>${Y("day_types",h)}</option>`)}</select>`;return n`<details class="card" data-tou-structure ?open=${!!this.errorPath&&/^(seasons|bands|week|holiday|day_types|default_band)/.test(this.errorPath)}>
      <summary>${a("מבנה התעריף: עונות, פסים וימים")}</summary>
      <div class="stru">
        <div class="col">
          <b>${a("עונות")}</b>
          ${t.seasons.map((r,i)=>n`<div class="season ${this.bad(`seasons[${i}]`)}" data-tou-season-def=${r.id}>
            <div class="row"><input aria-label=${a("שם העונה")} .value=${r.name_he} ?disabled=${e} @input=${o=>this.edit(l=>{l.seasons[i].name_he=o.target.value})} />
              ${e||t.seasons.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת העונה")} @click=${()=>this.edit(o=>{const[l]=o.seasons.splice(i,1);delete o.schedule[l.id],delete o.prices[l.id]})}></sw-button>`}</div>
            ${this.nameEn("seasons",i,r.id,r.name_en)}
            ${r.ranges.map((o,l)=>n`<div class="rng"><span class="mut">${a("מ")}</span><input class="md ltr" aria-label=${a("מתאריך (חודש-יום)")} placeholder="MM-DD" .value=${o[0]} ?disabled=${e} @change=${h=>{const u=h.target.value.trim();$a.test(u)&&this.edit(p=>{p.seasons[i].ranges[l][0]=u})}} />
              <span class="mut">${a("עד")}</span><input class="md ltr" aria-label=${a("עד תאריך (חודש-יום)")} placeholder="MM-DD" .value=${o[1]} ?disabled=${e} @change=${h=>{const u=h.target.value.trim();$a.test(u)&&this.edit(p=>{p.seasons[i].ranges[l][1]=u})}} />
              ${e||r.ranges.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת טווח תאריכים")} @click=${()=>this.edit(h=>{h.seasons[i].ranges.splice(l,1)})}></sw-button>`}</div>`)}
            ${e?d:n`<div><sw-button variant="ghost" size="sm" @click=${()=>this.edit(o=>{o.seasons[i].ranges.push(["01-01","01-31"])})}>${a("+ טווח תאריכים")}</sw-button></div>`}
          </div>`)}
          ${e?d:n`<div><sw-button size="sm" data-tou-add-season @click=${()=>this.edit(r=>{const i=oa("season",r.seasons.map(o=>o.id));r.seasons.push({id:i,name_he:"עונה חדשה",ranges:[["01-01","01-31"]]}),r.prices[i]={}})}>${a("+ עונה")}</sw-button></div>`}
          <div class="hint">${a("העונות חייבות לכסות את כל השנה בלי חפיפה. 29 בפברואר שייך לעונה של 28 בפברואר.")}</div>
        </div>
        <div class="col">
          <b>${a("פסי תעריף")}</b>
          ${t.bands.map((r,i)=>n`<div class="row ${this.bad(`bands[${i}]`)}"><span class="sw" style="background:${He(t,r.id)}"></span>
            <input aria-label=${a("שם הפס")} .value=${r.name_he} data-tou-band-name=${r.id} ?disabled=${e} @input=${o=>this.edit(l=>{l.bands[i].name_he=o.target.value})} />
            ${e||r.id===t.default_band||t.bands.length<2?d:n`<sw-button variant="ghost" size="sm" iconOnly icon="close" label=${a("הסרת הפס")} @click=${()=>this.edit(o=>{o.bands.splice(i,1);for(const l of Object.values(o.schedule))for(const h of Object.keys(l))l[h]=l[h].filter(u=>u[2]!==r.id),l[h].length||delete l[h];for(const l of Object.values(o.prices))delete l[r.id]})}></sw-button>`}</div>
            ${this.nameEn("bands",i,r.id,r.name_en)}`)}
          ${e||t.bands.length>=8?d:n`<div><sw-button size="sm" data-tou-add-band @click=${()=>this.edit(r=>{r.bands.push({id:oa("band",r.bands.map(i=>i.id)),name_he:"פס חדש"})})}>${a("+ פס")}</sw-button></div>`}
          <div class="fld"><label>${a("שאר השעות שייכות ל")}</label><select ?disabled=${e} @change=${r=>this.edit(i=>{i.default_band=r.target.value})}>${t.bands.map(r=>n`<option value=${r.id} .selected=${r.id===t.default_band}>${Y("bands",r)}</option>`)}</select></div>
          <b>${a("סוגי ימים")}</b>
          <div class="dt" data-tou-day-types>${t.day_types.map((r,i)=>n`<span class="${this.bad(`day_types[${i}]`)}">${r.name_he}</span>${this.nameEn("day_types",i,r.id,r.name_en)}`)}</div>
          <b>${a("ימים")}</b>
          <div class="dt">${Ua.map(r=>n`<span>${Va[r]}</span>${s(t.week[r],`week.${r}`,(i,o)=>{i.week[r]=o??i.day_types[0].id},!1)}`)}
            <span>${a("חג")}</span>${s(t.holiday,"holiday",(r,i)=>{r.holiday=i},!0)}
            <span>${a("ערב חג")}</span>${s(t.holiday_eve,"holiday_eve",(r,i)=>{r.holiday_eve=i},!0)}</div>
          <div class="hint">${a("יום שמתאים לכמה סוגים (שבת שהיא גם ערב חג) מקבל את הסוג המאוחר ברשימה:")} ${t.day_types.map(r=>Y("day_types",r)).join(` ${a("←")} `)}.</div>
        </div>
      </div>
    </details>`}render(){const t=this.definition;return t?n`<div class="tou" data-tou-editor>${this.prices(t)}${this.hours(t)}${this.structure(t)}</div>`:d}};Xt.styles=[...vt.styles,X`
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
    `];_e([y({attribute:!1})],Xt.prototype,"definition",2);_e([y({type:Boolean})],Xt.prototype,"readonly",2);_e([y()],Xt.prototype,"errorPath",2);_e([y()],Xt.prototype,"priceMode",2);_e([y({type:Number})],Xt.prototype,"vatRate",2);Xt=_e([A("elec-tou-editor")],Xt);function ba(t){const e=(t??"").trim(),s=/^(-?)(\d*)(?:\.(\d*))?$/.exec(e);if(!s||!s[2]&&!s[3])return e;const r=(s[2]??"").replace(/^0+(?=\d)/,"")||"0",i=(s[3]??"").replace(/0+$/,""),o=i?`${r}.${i}`:r;return o==="0"?"0":`${s[1]}${o}`}function Mn(t,e){return t.versions.length?t.versions.filter(r=>r.effective_from<=e).sort((r,i)=>r.effective_from<i.effective_from?1:-1)[0]??null:t.current&&t.current.effective_from<=e?t.current:null}const ga=t=>JSON.stringify(t??null);function On(t,e,s,r){const i=s??Mn(t,e.from),o=t.kind==="tou";return!i||e.mode!==i.price_mode||(o?ga(r)!==ga(i.definition):ba(e.price)!==ba(i.price))||s!==null&&e.from!==s.effective_from?"version":e.name.trim()!==t.name?"rename":"nothing"}function Sn(t,e){const s=t.slice().sort((h,u)=>h.effective_from<u.effective_from?1:h.effective_from>u.effective_from?-1:0),r=e?s.find(h=>h.id===e.id)??e:null,i=s.filter(h=>!r||h.effective_from>r.effective_from).reverse(),o=r?s.filter(h=>h.effective_from<r.effective_from):[],l=o.map((h,u)=>({...h,until:Re((u===0?r:o[u-1]).effective_from,-1)}));return{current:r,scheduled:i,past:l}}const wa=t=>t.used===!1;var Cn=Object.defineProperty,Pn=Object.getOwnPropertyDescriptor,T=(t,e,s,r)=>{for(var i=r>1?void 0:r?Pn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Cn(e,s,i),i};const ya=/^\d+(\.\d+)?$/,_a=/^#[0-9a-fA-F]{6}$/,zn=t=>{const e=[1,3,5].map(s=>parseInt(t.slice(s,s+2),16)/255).map(s=>s<=.03928?s/12.92:((s+.055)/1.055)**2.4);return .2126*e[0]+.7152*e[1]+.0722*e[2]};function ka(t){const e=t.current?.definition;return e?`${e.bands.map(s=>Y("bands",s,t.current?.names_en)).join(" / ")} · ${a("{n} עונות",{n:e.seasons.length})}`:a("לפי שעות")}let U=class extends vt{constructor(){super(...arguments),this.st="loading",this.tariffs=[],this.vat=null,this.settings=null,this.tOpen=!1,this.tEdit=null,this.tf={name:"",price:"",mode:"ex_vat",from:""},this.tErr={},this.tVer=null,this.tPlan=null,this.tKind="fixed",this.tDef=null,this.tErrPath="",this.tSource="",this.vOpen=!1,this.vf={rate:"",from:""},this.vErr={},this.busy=!1,this.error=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{const t=w();[this.tariffs,this.vat,this.settings]=await Promise.all([t.listTariffs(),t.getVat(),t.getSettings().catch(()=>null)]),this.st="ready"}catch(t){this.st=Hs(t)?"forbidden":"error"}}rate(){return this.vat?.current?Number(this.vat.current.rate_percent)/100:0}tariffColumns(){const t=s=>s.current?.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ"),e=s=>this.derived(s.current?.price??"0",s.current?.price_mode??"ex_vat");return[{key:"name",label:a("שם"),render:s=>n`<b>${s.name}</b>${s.kind==="tou"?n` <span class="chip" data-tone="info" data-nodot>${a("לפי שעות")}</span>`:d}`},{key:"price",label:a("מחיר שהוזן"),align:"end",render:s=>s.kind==="tou"?n`<span class="mut">${ka(s)}</span>`:n`<span class="num">${J(s.current?.price??0)} ₪</span>`},{key:"mode",label:a("הוזן"),render:s=>t(s)},{key:"ex",label:a("לפני מע״מ"),kind:"num",render:s=>s.kind==="tou"?"-":`${J(e(s).ex)} ₪`},{key:"inc",label:a("כולל מע״מ"),kind:"num",render:s=>s.kind==="tou"?"-":`${J(e(s).inc)} ₪`},{key:"from",label:a("בתוקף מ"),render:s=>n`<span class="num">${C(s.current?.effective_from??"")}</span>`},{key:"used",label:a("חשבונות"),render:s=>String(s.used_by)}]}derived(t,e){const s=Number(t)||0,r=this.rate();return e==="ex_vat"?{ex:s,vat:s*r,inc:s*(1+r)}:{ex:s/(1+r),vat:s-s/(1+r),inc:s}}openTariff(t){this.tEdit=t,this.tf=t?.current?{name:t.name,price:t.current.price??"",mode:t.current.price_mode,from:yt()}:{name:"",price:"",mode:this.settings?.default_price_mode??"ex_vat",from:yt()},this.tKind=t?.kind==="tou"?"tou":"fixed",this.tDef=t?.kind==="tou"&&t.current?.definition?Ke(t.current.definition):null,this.tSource="",this.tErrPath="",this.tErr={},this.tVer=null,this.tPlan=null,this.error="",this.tOpen=!0}async setKind(t){if(!(this.tEdit||this.tKind===t)&&(this.tKind=t,this.tErrPath="",this.error="",t==="tou"&&!this.tDef))try{const e=(await w().touTemplates())[0];this.tDef=Ke(e?.definition??la()),this.tSource=e?xr(e.source_he,e.source_en):""}catch(e){this.tDef=la(),this.error=L(e)}}editVersion(t){this.tEdit&&(this.tVer=t,this.tPlan=null,this.tErr={},this.tErrPath="",this.error="",this.tf={name:this.tEdit.name,price:t.price??"",mode:t.price_mode,from:t.effective_from},t.definition&&(this.tDef=Ke(t.definition)))}setTf(t){this.tf={...this.tf,...t},this.tPlan=null}planText(t){const e=s=>s.price===null?s.price_mode==="inc_vat"?a("מחירים לפי שעות כולל מע״מ"):a("מחירים לפי שעות לפני מע״מ"):`${J(s.price)} ₪ ${s.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ")}`;return`${e(t.old)} ← ${e(t.new)}. ${t.message_he}`}async saveTariff(){const t=this.tf,e=this.tKind==="tou",s={};if(t.name.trim()||(s.name=a("צריך לתת שם לתעריף")),!e&&(!ya.test(t.price)||Number(t.price)<=0)&&(s.price=a("המחיר חייב להיות מספר גדול מאפס")),at(t.from)||(s.from=a("צריך לבחור תאריך")),this.tErr=s,!(Object.keys(s).length||this.busy||e&&!this.tDef)){this.busy=!0,this.error="",this.tErrPath="";try{const r={name:t.name.trim(),price:e?"":t.price,price_mode:t.mode,effective_from:t.from,definition:e?this.tDef:null};if(this.tEdit){const i=On(this.tEdit,t,this.tVer,e?this.tDef:null);if(i==="rename")await w().renameTariff(this.tEdit.id,r.name);else if(i==="version"){const o=await w().correctTariffVersion(this.tEdit.id,r,{replaceId:this.tVer?.id??null,base:this.tVer,confirm:!!this.tPlan});if(!o.applied&&o.plan){this.tPlan=o.plan;return}}}else await w().createTariff(r);this.tPlan=null,this.tOpen=!1,this.tariffs=await w().listTariffs()}catch(r){const i=ve(r);Object.keys(i).length?this.tErr=i:this.error=L(r);const o=_i(r)[0];o&&(o.field==="definition"||o.field.startsWith("definition."))&&(this.tErrPath=o.field.replace(/^definition\.?/,""))}finally{this.busy=!1}}}async saveVat(){const t={};if((!ya.test(this.vf.rate)||Number(this.vf.rate)>50)&&(t.rate_percent=a("שיעור המע״מ חייב להיות בין 0 ל-50")),at(this.vf.from)||(t.effective_from=a("צריך לבחור תאריך")),this.vErr=t,!(Object.keys(t).length||this.busy)){this.busy=!0,this.error="";try{this.vat=await w().addVat(this.vf.rate,this.vf.from),this.vOpen=!1}catch(e){const s=ve(e);Object.keys(s).length?this.vErr=s:this.error=L(e)}finally{this.busy=!1}}}async deleteVat(t){if(!(this.busy||!wa(t)||!F().manage||!await Nr({heading:a("מחיקת שיעור המע״מ"),body:a("למחוק את שיעור המע״מ {r}% מ-{d}? אף חיוב לא השתמש בו.",{r:t.rate_percent,d:C(t.effective_from)}),confirmLabel:a("מחיקה"),danger:!0}))){this.busy=!0,this.error="";try{this.vat=await w().deleteVat(t.id)}catch(s){this.error=L(s);try{this.vat=await w().getVat()}catch{}}finally{this.busy=!1}}}vatDel(t,e){return!e||!wa(t)?d:n`<sw-button variant="ghost" size="sm" data-vat-delete=${t.id} ?disabled=${this.busy} description=${`${a("מחיקת שיעור המע״מ")} ${t.rate_percent}% ${a("מ-")}${C(t.effective_from)}`} @click=${()=>void this.deleteVat(t)}>${a("מחיקה")}</sw-button>`}async setMode(t){if(!(!this.settings||!F().manage||this.settings.default_price_mode===t))try{this.settings=await w().saveSettings(this.settings.revision,{default_price_mode:t}),this.error=""}catch(e){this.error=L(e)}}render(){const t=F();if(!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-prices" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה למחירים"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-prices" data-state="loading">${_t(4)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-prices" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה למחירים"))}</div>`;if(this.st==="error")return n`<div class="page" data-elec="settings-prices" data-state="error">${P("error","warning",a("לא ניתן לטעון את המחירים"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;const{current:e,scheduled:s,past:r}=Sn(this.vat?.items??[],this.vat?.current),i=t.manage,o=this.derived(this.tf.price,this.tf.mode),l=this.settings?.default_price_mode??"ex_vat";return n`<div class="page" data-elec="settings-prices" data-state="ready">
      ${this.error&&!this.tOpen&&!this.vOpen?z("err",this.error):d}
      ${e?d:z("warn",a("לא הוגדר שיעור מע״מ. בלי שיעור אי אפשר להפיק חיובים."))}
      <div class="cols side-l">
        <div class="card ${this.phone?"":"flush"}"><div class="hd"><b class="h3">${a("תעריפים")}</b><span class="sp"></span>${i?n`<sw-button variant="primary" size="sm" data-new-tariff @click=${()=>this.openTariff(null)}>${a("+ תעריף")}</sw-button>`:d}</div>
          ${this.tariffs.length?this.phone?n`<div class="list" data-tariffs>${this.tariffs.map(h=>n`<button type="button" class="li" data-tariff-row=${h.id} data-kind=${h.kind} ?disabled=${!i} @click=${()=>i&&this.openTariff(h)}><div class="grow"><div class="t1">${h.name}</div><div class="t2">${h.kind==="tou"?n`${ka(h)} · `:d}${h.current?.price_mode==="inc_vat"?a("הוזן כולל מע״מ"):a("הוזן לפני מע״מ")} · ${a("מ-")}${b(C(h.current?.effective_from??""))}</div></div>${h.kind==="tou"?n`<span class="chip c-acc nodot">${a("לפי שעות")}</span>`:n`<b class="num">${J(h.current?.price??0)} ₪</b>`}</button>`)}</div>`:n`<sw-table bare class="t" data-tariffs ?static-rows=${!i} .columns=${this.tariffColumns()} .rows=${this.tariffs}
                  .rowAttrs=${h=>({"data-tariff-row":String(h.id),"data-kind":String(h.kind)})}
                  @row-select=${i?h=>this.openTariff(h.detail.row):d}></sw-table>`:P("empty","bolt",a("אין תעריפים עדיין"),i?{label:a("+ תעריף"),primary:!0,run:()=>this.openTariff(null)}:void 0)}
        </div>
        <div class="col">
          <div class="card" data-card="vat"><div class="hd"><b class="h3">${a("שיעור מע״מ")}</b><span class="sp"></span>${i?n`<sw-button size="sm" data-new-vat @click=${()=>{this.vf={rate:"",from:yt()},this.vErr={},this.error="",this.vOpen=!0}}>${a("+ שיעור חדש")}</sw-button>`:d}</div>
            ${e?n`<div class="row" style="align-items:baseline"><span style="font-size:var(--sw-fs-3xl);font-weight:700" data-vat-rate>${b(e.rate_percent+"%")}</span><span class="mut">${a("מ-")}${b(C(e.effective_from))}</span><span class="sp"></span>${this.vatDel(e,i)}</div>`:n`<div class="mut">${a("לא הוגדר")}</div>`}
            ${s.map(h=>n`<div class="ver" style="margin-block-start:var(--sw-s-2)" data-vat-scheduled=${h.id}><span class="num">${h.rate_percent}%</span><span>${a("מ-")}${b(C(h.effective_from))}</span><span class="chip c-acc nodot">${a("מתוכנן")}</span><span class="sp"></span>${this.vatDel(h,i)}</div>`)}
            ${r.map(h=>n`<div class="ver" style="margin-block-start:var(--sw-s-2)" data-vat-past=${h.id}><span class="num">${h.rate_percent}%</span><span>${a("עד")} ${b(C(h.until))}</span><span class="sp"></span>${this.vatDel(h,i)}</div>`)}</div>
          <div class="card" data-card="mode"><div class="hd"><b class="h3">${a("ברירת מחדל להזנת מחיר")}</b></div><div class="list" role="radiogroup" aria-label=${a("ברירת מחדל להזנת מחיר")}>
            ${["ex_vat","inc_vat"].map(h=>n`<label class="li ${l===h?"sel":""}"><input type="radio" name="mode" data-default-mode=${h} .checked=${l===h} ?disabled=${!i} @change=${()=>void this.setMode(h)} /><span class="ind"></span><div class="grow t1">${h==="ex_vat"?a("לפני מע״מ"):a("כולל מע״מ")}</div></label>`)}</div></div>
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
          <sw-field class="fld" label=${a("בתוקף מתאריך")}><input id="tf" type="date" lang=${Ct()} class="ltr ${this.tErr.effective_from?"err":""}" aria-invalid=${this.tErr.effective_from?"true":"false"} data-tariff-from .value=${this.tf.from} @change=${h=>this.setTf({from:h.target.value})} />${this.tErr.effective_from?n`<div class="msg" role="alert" slot="message">${this.tErr.effective_from}</div>`:d}</sw-field>
        </div>
        ${this.tKind==="fixed"&&e?n`<div class="card soft" data-tariff-derived><dl class="kv"><dt>${a("לפני מע״מ")}</dt><dd>${b(J(o.ex)+" ₪")}</dd><dt>${a("מע״מ")} ${b(e.rate_percent+"%")}</dt><dd>${b(J(o.vat)+" ₪")}</dd><dt>${a("כולל מע״מ")}</dt><dd>${b(J(o.inc)+" ₪")}</dd></dl></div>`:d}
        ${this.tKind==="tou"&&this.tSource&&!this.tEdit?z("info",this.tSource):d}
        ${this.tKind==="tou"&&this.tDef?n`<elec-tou-editor .definition=${this.tDef} .priceMode=${this.tf.mode} .vatRate=${e?Number(e.rate_percent)/100:null} .errorPath=${this.tErrPath}
            @tou-change=${h=>{this.tDef=h.detail,this.tPlan=null,this.tErrPath=""}}></elec-tou-editor>`:d}
        ${this.tEdit&&this.tEdit.versions.length?n`<b class="h3">${a("גרסאות")}</b><div class="list" data-tariff-versions>${this.tEdit.versions.map(h=>n`<div class="ver" data-version=${h.id} aria-current=${this.tVer?.id===h.id?"true":"false"}><span class="num">${h.definition?a("לפי שעות"):`${J(h.price??0)} ₪`}</span><span>${h.price_mode==="inc_vat"?a("כולל מע״מ"):a("לפני מע״מ")} · ${a("מ-")}${b(C(h.effective_from))}</span>${F().manage?n`<button type="button" class="btn ghost sm" data-version-edit=${h.id} aria-label=${a("תיקון המחיר")} @click=${()=>this.editVersion(h)}>${a("תיקון")}</button>`:d}</div>`)}</div>`:d}
        ${this.tPlan?z("warn",this.planText(this.tPlan)):d}
        ${this.error?z("err",this.error):d}
        <sw-button variant="primary" slot="actions" data-save ?disabled=${this.busy} @click=${()=>void this.saveTariff()}>${this.tPlan?a("אישור והחלפה"):this.tVer?a("שמירת תיקון"):a("שמירה")}</sw-button>
        <sw-button slot="actions" @click=${()=>this.tOpen=!1}>${a("ביטול")}</sw-button>
      </elec-dialog>
      <elec-dialog heading=${a("שיעור מע״מ חדש")} ?open=${this.vOpen} data-dialog="vat" @close=${()=>this.vOpen=!1}>
        <div class="form">
          <sw-field class="fld" label=${a("שיעור")} unit="%"><input id="vr" class="ltr ${this.vErr.rate_percent?"err":""}" aria-invalid=${this.vErr.rate_percent?"true":"false"} data-vat-input inputmode="decimal" .value=${this.vf.rate} @input=${h=>this.vf={...this.vf,rate:h.target.value}} />${this.vErr.rate_percent?n`<div class="msg" role="alert" slot="message">${this.vErr.rate_percent}</div>`:d}</sw-field>
          <sw-field class="fld" label=${a("בתוקף מתאריך")}><input id="vf" type="date" lang=${Ct()} class="ltr ${this.vErr.effective_from?"err":""}" aria-invalid=${this.vErr.effective_from?"true":"false"} data-vat-from .value=${this.vf.from} @change=${h=>this.vf={...this.vf,from:h.target.value}} />${this.vErr.effective_from?n`<div class="msg" role="alert" slot="message">${this.vErr.effective_from}</div>`:d}</sw-field>
        </div>
        ${this.error?z("err",this.error):d}
        <sw-button variant="primary" slot="actions" data-save ?disabled=${this.busy} @click=${()=>void this.saveVat()}>${a("שמירה")}</sw-button>
        <sw-button slot="actions" @click=${()=>this.vOpen=!1}>${a("ביטול")}</sw-button>
      </elec-dialog>
    </div>`}};T([c()],U.prototype,"st",2);T([c()],U.prototype,"tariffs",2);T([c()],U.prototype,"vat",2);T([c()],U.prototype,"settings",2);T([c()],U.prototype,"tOpen",2);T([c()],U.prototype,"tEdit",2);T([c()],U.prototype,"tf",2);T([c()],U.prototype,"tErr",2);T([c()],U.prototype,"tVer",2);T([c()],U.prototype,"tPlan",2);T([c()],U.prototype,"tKind",2);T([c()],U.prototype,"tDef",2);T([c()],U.prototype,"tErrPath",2);T([c()],U.prototype,"tSource",2);T([c()],U.prototype,"vOpen",2);T([c()],U.prototype,"vf",2);T([c()],U.prototype,"vErr",2);T([c()],U.prototype,"busy",2);T([c()],U.prototype,"error",2);U=T([A("elec-settings-prices")],U);function Nn(t,e,s){const r=yt();return{schema:"arx.energy.bill_snapshot/1",doc:{title_he:"חשבון צריכת חשמל ודרישת תשלום",subtitle_he:"אינו חשבונית מס",is_tax_invoice:!1},bill:{id:"",number:"2026-09-0001",revision:1,replaces:null,state:"issued",issue_date:r,due_date:e.mode==="net_days"?Re(r,e.days):`${r.slice(0,7)}-${String(e.day_of_month).padStart(2,"0")}`,expected_due_date:null,payment_terms:{mode:e.mode,days:e.days,day_of_month:e.day_of_month}},period:{from:"2026-09-01",to:"2026-09-30",days:30},business:{...t,logo:s?{sha256:"x",mime:"image/png"}:null},customer:{id:"c",customer_number:"0001",name:"לקוח לדוגמה",address:"רחוב הדוגמה 12, עיר לדוגמה",phone:"",email:"",tax_id:""},account:{id:"a",name:"חשבון לדוגמה",tariff:{id:"t",name:"תעריף"},formula:{text:"[מונה]",sentence_he:"מונה לדוגמה"}},meters:[{meter_id:"m",name:"מונה לדוגמה",coefficient:"1",start:{at:"2026-09-01T00:00:00Z",reading_kwh:"1000.00",kind:"reading"},end:{at:"2026-09-30T23:59:00Z",reading_kwh:"1776.20",kind:"reading"},consumption_kwh:"776.20",contribution_kwh:"776.20"}],lines:[{from:"2026-09-01",to:"2026-09-30",kwh:"776.20",price_entered:"0.5430",price_mode:"ex_vat",unit_price_ex_vat:"0.5430",amount_ex_vat:"421.48",vat_rate_percent:"18",vat_amount:"75.87",total:"497.35"}],totals:{currency:"ILS",kwh:"776.20",amount_ex_vat:"421.48",vat_amount:"75.87",total:"497.35",vat_breakdown:[{rate_percent:"18",base:"421.48",vat:"75.87"}],price_mode_note_he:null},notes:[],history:{current:null,previous:[],same_period_last_year:null},meta:{software_version:"",computed_at:""}}}let Pt=class extends vt{constructor(){super(...arguments),this.st="loading",this.s=null,this.biz={name:"",registration_no:"",address:"",phone:"",email:"",accent_color:"#2767ed",footer_note:""},this.terms={mode:"net_days",days:14,day_of_month:15},this.delay="6",this.errs={},this.busy=!1,this.error="",this.ok=!1}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{this.apply(await w().getSettings()),this.st="ready"}catch(t){this.st=Hs(t)?"forbidden":"error"}}apply(t){this.s=t,this.biz={...t.business},this.terms={...t.payment_terms},this.delay=String(t.auto.delay_hours)}keepEdits(t){this.s=t}validate(){const t={};return this.biz.email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.biz.email)&&(t.email=a("כתובת דוא״ל לא תקינה")),_a.test(this.biz.accent_color)?zn(this.biz.accent_color)>.6&&(t.accent_color=a("הצבע בהיר מדי להדפסה")):t.accent_color=a("צבע לא תקין"),this.terms.mode==="net_days"&&!(Number.isInteger(this.terms.days)&&this.terms.days>=0&&this.terms.days<=120)&&(t.days=a("מספר הימים חייב להיות בין 0 ל-120")),this.terms.mode==="day_of_month"&&!(Number.isInteger(this.terms.day_of_month)&&this.terms.day_of_month>=1&&this.terms.day_of_month<=31)&&(t.day_of_month=a("היום בחודש חייב להיות בין 1 ל-31")),(!/^\d+$/.test(this.delay)||Number(this.delay)>72)&&(t.delay_hours=a("ההשהיה חייבת להיות בין 0 ל-72 שעות")),this.errs=t,!Object.keys(t).length}async save(){if(!(!this.s||this.busy||!this.validate())){this.busy=!0,this.error="",this.ok=!1;try{this.apply(await w().saveSettings(this.s.revision,{business:this.biz,payment_terms:this.terms,auto:{delay_hours:Number(this.delay)}})),this.ok=!0}catch(t){const e=ve(t);Object.keys(e).length?this.errs=e:this.error=L(t)}finally{this.busy=!1}}}async logo(t){if(t){if(this.error="",!/^image\/(png|jpeg)$/.test(t.type)||t.size>1024*1024){this.error=a("הלוגו חייב להיות PNG או JPEG עד 1MB.");return}try{await w().uploadLogo(t),this.keepEdits(await w().getSettings())}catch(e){this.error=L(e)}}}async removeLogo(){try{await w().removeLogo(),this.keepEdits(await w().getSettings())}catch(t){this.error=L(t)}}fld(t,e,s={}){const r=this.errs[t];return n`<sw-field class="fld ${s.wide?"wide":""}" label=${e}>
      ${s.area?n`<textarea id="b-${t}" name=${t} .value=${this.biz[t]} @input=${i=>this.biz={...this.biz,[t]:i.target.value}}></textarea>`:n`<input id="b-${t}" name=${t} class="${s.ltr?"ltr":""} ${r?"err":""}" aria-invalid=${r?"true":"false"} .value=${this.biz[t]} @input=${i=>{this.biz={...this.biz,[t]:i.target.value},this.errs={...this.errs,[t]:""}}} />`}
      ${r?n`<div class="msg" role="alert" slot="message" data-field-error=${t}>${r}</div>`:d}</sw-field>`}render(){const t=F();if(!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-business" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לפרטי העסק"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-business" data-state="loading">${_t(4)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-business" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה לפרטי העסק"))}</div>`;if(this.st==="error"||!this.s)return n`<div class="page" data-elec="settings-business" data-state="error">${P("error","warning",a("לא ניתן לטעון את ההגדרות"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;const e=t.manage,s=this.s,r=s.logo?w().logoUrl(s.logo.sha256):"",i=ki("accent","light",8),o=this.terms;return n`<div class="page" data-elec="settings-business" data-state="ready">
      <div class="cols side-l"><div class="card" style="min-inline-size:0"><fieldset style="border:0;margin:0;padding:0;min-inline-size:0" ?disabled=${!e}><div class="form">
        <div class="fld wide"><span class="lbl">${a("לוגו")}</span><div class="row">
          <div class="chip c-mut nodot" style="inline-size:96px;block-size:96px;padding:0;justify-content:center;border-radius:var(--sw-r-lg);overflow:hidden" data-logo>${r?n`<img src=${r} alt=${a("לוגו")} style="max-inline-size:100%;max-block-size:100%" />`:n`<span class="mut">${a("אין לוגו")}</span>`}</div>
          <div><label class="btn" style="cursor:pointer">${s.logo?a("החלפה"):a("העלאת לוגו")}<input type="file" accept="image/png,image/jpeg" data-logo-input style="position:absolute;inline-size:1px;block-size:1px;opacity:0" @change=${l=>void this.logo(l.target.files?.[0])} /></label>
            ${s.logo?n` <sw-button variant="ghost" data-logo-remove @click=${()=>void this.removeLogo()}>${a("הסרה")}</sw-button>`:d}<div class="mut" style="margin-block-start:6px">${a("PNG או JPEG, עד 1MB")}</div></div></div></div>
        ${this.fld("name",a("שם העסק"),{wide:!0})}${this.fld("registration_no",a("ח.פ. / ע.מ."),{ltr:!0})}${this.fld("phone",a("טלפון"),{ltr:!0})}${this.fld("address",a("כתובת"),{wide:!0})}${this.fld("email",a("דוא״ל"),{ltr:!0})}
        <div class="fld"><span class="lbl" id="acc">${a("צבע המותג")}</span><div class="row" role="group" aria-labelledby="acc" data-accent>
          ${i.map(l=>n`<button type="button" class="tok swatch" data-swatch=${l} aria-label=${a("צבע {c}",{c:l})} aria-pressed=${this.biz.accent_color.toLowerCase()===l} style="background:${l};border:2px solid ${this.biz.accent_color.toLowerCase()===l?"var(--sw-text)":"transparent"}" @click=${()=>this.biz={...this.biz,accent_color:l}}></button>`)}
          <input type="color" data-accent-color aria-label=${a("בחירה חופשית של צבע")} .value=${_a.test(this.biz.accent_color)?this.biz.accent_color:"#2767ed"} @input=${l=>this.biz={...this.biz,accent_color:l.target.value}} /></div>
          ${this.errs.accent_color?n`<div class="msg" role="alert" data-field-error="accent_color">${this.errs.accent_color}</div>`:d}</div>
        ${this.fld("footer_note",a("הערה קבועה בתחתית החיוב"),{wide:!0,area:!0})}
        <div class="fld wide"><span class="lbl">${a("מספור חיובים")}</span><div class="row" data-numbering style="padding:8px 12px;border:1px solid var(--sw-border-strong);border-radius:var(--sw-r-sm)"><span class="num">${s.numbering.format}</span><span class="sp"></span><span class="mut">${a("שנה-חודש-מספר לקוח, למשל")} ${b("2026-12-0001")}</span></div></div>
        <div class="fld wide"><span class="lbl" id="pt">${a("תנאי תשלום")}</span><div class="row"><sw-segmented label=${a("תנאי תשלום")} value=${o.mode} @change=${l=>this.terms={...o,mode:l.detail.value}}
        .options=${[{value:"net_days",label:a("ימים מיום ההפקה"),attrs:{"data-terms":"net_days"}},{value:"day_of_month",label:a("יום קבוע בחודש"),attrs:{"data-terms":"day_of_month"}}]}></sw-segmented>
          ${o.mode==="net_days"?n`<sw-field class="terms-n" style="inline-size:132px" unit=${a("ימים")}><input class="ltr ${this.errs.days?"err":""}" data-days type="number" min="0" max="120" aria-label=${a("ימים לתשלום")} aria-invalid=${this.errs.days?"true":"false"} .value=${String(o.days)} @input=${l=>this.terms={...o,days:Number(l.target.value)}} /></sw-field>`:n`<sw-field class="terms-n" style="inline-size:132px" unit=${a("בחודש")}><input class="ltr ${this.errs.day_of_month?"err":""}" data-day-of-month type="number" min="1" max="31" aria-label=${a("יום בחודש")} aria-invalid=${this.errs.day_of_month?"true":"false"} .value=${String(o.day_of_month)} @input=${l=>this.terms={...o,day_of_month:Number(l.target.value)}} /></sw-field>`}</div>
          ${this.errs.days||this.errs.day_of_month?n`<div class="msg" role="alert" data-field-error="terms">${this.errs.days||this.errs.day_of_month}</div>`:d}</div>
        <sw-field class="fld wide delay" style="max-inline-size:340px" label=${a("יצירת טיוטה אוטומטית")} unit=${a("שעות אחרי סוף התקופה")}><input id="dl" class="ltr ${this.errs.delay_hours?"err":""}" aria-invalid=${this.errs.delay_hours?"true":"false"} data-delay type="number" min="0" max="72" .value=${this.delay} @input=${l=>{this.delay=l.target.value,this.errs={...this.errs,delay_hours:""}}} />${this.errs.delay_hours?n`<div class="msg" role="alert" slot="message" data-field-error="delay_hours">${this.errs.delay_hours}</div>`:d}</sw-field>
      </div></fieldset>
      ${this.error?z("err",this.error):d}${this.ok?z("ok",a("ההגדרות נשמרו")):d}
      ${e?n`<div class="row" style="margin-block-start:14px"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save()}>${a("שמירה")}</sw-button></div>`:d}</div>
      <div class="card"><div class="hd"><b class="h3">${a("תצוגה מקדימה")}</b></div><div style="overflow:hidden;max-block-size:320px;border-radius:var(--sw-r-sm)" data-preview><elec-bill-paper .snapshot=${Nn(this.biz,o,!!s.logo)} .logo=${r} hash=""></elec-bill-paper></div></div></div>
    </div>`}};T([c()],Pt.prototype,"st",2);T([c()],Pt.prototype,"s",2);T([c()],Pt.prototype,"biz",2);T([c()],Pt.prototype,"terms",2);T([c()],Pt.prototype,"delay",2);T([c()],Pt.prototype,"errs",2);T([c()],Pt.prototype,"busy",2);T([c()],Pt.prototype,"error",2);T([c()],Pt.prototype,"ok",2);Pt=T([A("elec-settings-business")],Pt);var Tn=Object.defineProperty,Dn=Object.getOwnPropertyDescriptor,ke=(t,e,s,r)=>{for(var i=r>1?void 0:r?Dn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Tn(e,s,i),i};let Qe=class extends vt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams}render(){const[t,e]=this.segments;return t?t==="new"?n`<elec-account-wizard></elec-account-wizard>`:e==="edit"?n`<elec-account-wizard .accountId=${t}></elec-account-wizard>`:n`<elec-account-page .accountId=${t} .tab=${e==="history"||e==="bills"?e:"status"}></elec-account-page>`:n`<elec-accounts-list></elec-accounts-list>`}};ke([y({attribute:!1})],Qe.prototype,"segments",2);ke([y({attribute:!1})],Qe.prototype,"params",2);Qe=ke([A("elec-accounts-page")],Qe);let Je=class extends vt{constructor(){super(...arguments),this.segments=[],this.params=new URLSearchParams}render(){const[t]=this.segments;return t?n`<elec-bill-page .billId=${t}></elec-bill-page>`:n`<elec-bills-list></elec-bills-list>`}};ke([y({attribute:!1})],Je.prototype,"segments",2);ke([y({attribute:!1})],Je.prototype,"params",2);Je=ke([A("elec-bills-page")],Je);var In=Object.defineProperty,Rn=Object.getOwnPropertyDescriptor,R=(t,e,s,r)=>{for(var i=r>1?void 0:r?Rn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&In(e,s,i),i};const jn=[{id:"kWh",label:a("קוט״ש")},{id:"Wh",label:a("וואט־שעה")},{id:"MWh",label:a("מגוואט־שעה")}],Xa=X`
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
  ${xi}
`;let be=class extends Nt{constructor(){super(...arguments),this.bubbleSkin=new Qt(this),this.log=null,this.canManage=!1,this.error=""}open(t){this.dispatchEvent(new CustomEvent("open-dialog",{detail:t}))}calLine(t){const e=t.calibration;return e.identity?n`<div class="cal" data-calibration="none">${a("ללא כיול: הקריאות כפי שהמונה מדווח")}</div>`:n`<div class="cal" data-calibration=${e.calibration_id??""}>${a("כיול מ-")}<span class="num">${$e(e.effective_date)}</span> · ${a("מקדם")} <span class="num">${e.factor}</span>
      · ${a("הפרש")} <span class="num ltr">${Te(e.offset_kwh)}</span> ${a("קוט״ש")}</div>`}reading(t){const e=t.deviation_kwh==null?a("אין ערך מערכת לזמן הזה"):n`${a("מהמערכת")} <span class="num ltr">${Te(t.deviation_kwh)}</span>`;return n`<div class="li ${t.voided_at?"dis":""}" data-reading=${t.id??""}>
      <div class="grow">
        <div class="t1"><span class="num">${re(t.value_kwh)}</span> ${a("קוט״ש")} · <span class="num">${me(t.read_at)}</span></div>
        <div class="t2 wrap">${e}${t.created_by_name?` · ${t.created_by_name}`:""}${t.note?` · ${t.note}`:""}${t.voided_at?n` · <b>${a("בוטלה")}</b>${t.voided_by_name?` (${t.voided_by_name})`:""}`:""}</div>
      </div>
      <span class="chip nodot ${t.effect==="allocation"?"c-acc":"c-mut"}" data-effect=${t.effect_reason} title=${t.message}>${gn[t.effect_reason]}</span>
      ${this.canManage&&t.can_undo&&t.id?n`<sw-button size="sm" variant="ghost" data-reading-undo=${t.id} @click=${()=>this.open({kind:"undo-reading",id:t.id})}>${a("ביטול")}</sw-button>`:d}
    </div>`}calibration(t){return n`<div class="li ${t.voided_at?"dis":""}" data-cal=${t.id??""}>
      <div class="grow">
        <div class="t1">${a("מ-")}<span class="num">${$e(t.effective_date)}</span> · ${a("מקדם")} <span class="num">${t.factor}</span> · ${a("הפרש")} <span class="num ltr">${Te(t.offset_kwh)}</span></div>
        <div class="t2 wrap">${t.created_by_name??""}${t.note?` · ${t.note}`:""}${t.voided_at?n` · <b>${a("בוטל")}</b>`:""}</div>
      </div>
      ${t.in_force?n`<span class="chip nodot c-acc">${a("בתוקף")}</span>`:d}
      ${this.canManage&&t.can_undo&&t.id?n`<sw-button size="sm" variant="ghost" data-cal-undo=${t.id} @click=${()=>this.open({kind:"undo-calibration",id:t.id})}>${a("ביטול")}</sw-button>`:d}
    </div>`}render(){const t=this.log;return n`<div class="rd" data-readings>
      <div class="row"><h3>${a("קריאות ידניות וכיול")}</h3><span class="sp"></span>
        ${this.canManage&&t?n`<div class="acts"><sw-button size="sm" data-reading-add @click=${()=>this.open({kind:"reading"})}>${a("קריאה ידנית")}</sw-button>
              <sw-button size="sm" data-calibrate @click=${()=>this.open({kind:"calibrate"})}>${a("כיול")}</sw-button></div>`:d}</div>
      ${this.error?n`<div class="alert err" role="alert" data-readings-error>${this.error}</div>`:d}
      ${t?n`${this.calLine(t)}
            ${this.canManage&&t.suggestion?n`<div class="alert info sug" data-suggestion><div>${a("לפי שתי קריאות ההשוואה: מקדם")} <span class="num">${t.suggestion.factor}</span></div><span class="sp"></span>
                  <sw-button size="sm" data-suggestion-apply @click=${()=>this.open({kind:"calibrate",factor:t.suggestion.factor,anchor:t.suggestion.anchor_reading_id})}>${a("כיול לפי ההצעה")}</sw-button></div>`:d}
            ${t.items.length?n`<div class="list" data-reading-list>${t.items.map(e=>this.reading(e))}</div>`:n`<div class="mut" data-reading-empty>${a("אין קריאות ידניות")}</div>`}
            ${t.calibrations.length?n`<h4>${a("כיולים")}</h4><div class="list" data-cal-list>${t.calibrations.map(e=>this.calibration(e))}</div>`:d}`:this.error?d:n`<div class="skl" style="inline-size:60%"></div>`}
    </div>`}};be.styles=[Tt,Xa];R([y({attribute:!1})],be.prototype,"log",2);R([y({type:Boolean})],be.prototype,"canManage",2);R([y()],be.prototype,"error",2);be=R([A("elec-meter-readings")],be);let j=class extends Nt{constructor(){super(...arguments),this.bubbleSkin=new Qt(this),this.meterId="",this.ratio=1,this.log=null,this.kind="",this.targetId="",this.presetFactor="",this.presetAnchor="",this.when="",this.value="",this.unit="kWh",this.note="",this.preview=null,this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.date="",this.mode="anchor",this.anchor="",this.factor="1",this.offset="0",this.reason="",this.timer=0,this.seq=0}willUpdate(t){t.has("kind")&&this.kind&&this.reset()}disconnectedCallback(){window.clearTimeout(this.timer),super.disconnectedCallback()}reset(){if(this.preview=null,this.previewError="",this.error="",this.fieldErrors={},this.busy=!1,this.reason="",this.note="",this.kind==="reading"&&(this.when=$s(new Date),this.value="",this.unit="kWh"),this.kind==="calibrate"){const t=$s(new Date).slice(0,10),e=this.log?.first_calibration_date??"";this.date=e&&e>t?e:t,this.factor=this.presetFactor||"1";const s=this.anchors();this.anchor=this.presetAnchor||s[0]?.id||"",this.mode=s.length?"anchor":"offset",this.offset="0",this.schedule()}}anchors(){return(this.log?.items??[]).filter(t=>!t.voided_at&&t.id&&(t.system_kwh!=null||t.effect==="allocation"))}close(){window.clearTimeout(this.timer),this.dispatchEvent(new CustomEvent("close"))}saved(t){this.dispatchEvent(new CustomEvent("saved",{detail:t}))}readingBody(t){const e={},s=bn(this.when);s?Date.parse(s)>Date.now()+3e5&&(e.when=a("זמן הקריאה בעתיד")):e.when=a("צריך לבחור תאריך ושעה");const r=Ge(this.value);return r==null&&(e.value=a("צריך להזין מספר תקין")),t||(this.fieldErrors=e),Object.keys(e).length||!s||r==null?null:{read_at:s,value:r,unit:this.unit,...this.note.trim()?{note:this.note.trim()}:{},dry_run:t}}calibrationBody(t){const e={};/^\d{4}-\d{2}-\d{2}$/.test(this.date)||(e.date=a("צריך לבחור תאריך"));const s=$n(this.factor);s==null&&(e.factor=a("מקדם בין 0.5 ל-2"));let r="0";if(this.mode==="offset"){const i=this.offset.trim().replace(",",".");r=/^[-−]?\d+(\.\d+)?$/.test(i)?i.replace("−","-"):null,r==null&&(e.offset=a("צריך להזין מספר תקין"))}else this.anchor||(e.anchor=a("צריך לבחור קריאה"));return t||(this.fieldErrors=e),Object.keys(e).length||s==null?null:{effective_date:this.date,factor:s,...this.mode==="anchor"?{anchor_reading_id:this.anchor}:{offset_kwh:r??"0"},...this.note.trim()?{note:this.note.trim()}:{},dry_run:t}}schedule(){window.clearTimeout(this.timer),this.timer=window.setTimeout(()=>void this.runPreview(),350)}async runPreview(){const t=++this.seq;try{if(this.kind==="reading"){const e=this.readingBody(!0);if(!e)return this.preview=null,void(this.previewError="");const s=await Ze(this.meterId,e);t===this.seq&&(this.preview=s.reading,this.previewError="")}else if(this.kind==="calibrate"){const e=this.calibrationBody(!0);if(!e)return this.preview=null,void(this.previewError="");const s=await ma(this.meterId,e);t===this.seq&&(this.preview=s.calibration,this.previewError="")}}catch(e){t===this.seq&&(this.preview=null,this.previewError=tt(e))}}async save(){if(this.busy)return;const t=this.kind==="reading"?this.readingBody(!1):this.calibrationBody(!1);if(t){this.busy=!0,this.error="";try{const e=this.kind==="reading"?await Ze(this.meterId,t):await ma(this.meterId,t);e.log&&this.saved(e.log),this.close()}catch(e){this.error=tt(e);const s=Ei(e);s.length&&(this.fieldErrors=Object.fromEntries(s.map(r=>[r==="read_at"?"when":r==="effective_date"?"date":r==="offset_kwh"?"offset":r==="anchor_reading_id"?"anchor":r," "])))}finally{this.busy=!1}}}async undo(){if(!this.busy){this.busy=!0,this.error="";try{const t=this.kind==="undo-reading"?await fn(this.meterId,this.targetId,this.reason.trim()||void 0):await vn(this.meterId,this.targetId,this.reason.trim()||void 0);this.saved(t),this.close()}catch(t){this.error=tt(t)}finally{this.busy=!1}}}fieldMsg(t){const e=this.fieldErrors[t];return e&&e.trim()?n`<div class="msg" role="alert" data-field-error=${t}>${e}</div>`:d}readingPreview(){const t=this.preview;return this.previewError?n`<div class="alert warn" role="status" data-reading-preview="error">${this.previewError}</div>`:t?n`<div class="pv" data-reading-preview=${t.effect_reason}>
      <dl class="kv">
        ${t.ratio==null?d:n`<dt>${a("אחרי יחס {ratio}",{ratio:t.ratio})}</dt><dd data-reading-primary><span class="num">${re(t.value_kwh)}</span> ${a("קוט״ש")}</dd>`}
        <dt>${a("המערכת באותו זמן")}</dt><dd>${t.system_kwh==null?a("אין ערך"):n`<span class="num">${re(t.system_kwh)}</span> ${a("קוט״ש")}`}</dd>
        ${t.deviation_kwh==null?d:n`<dt>${a("הפרש")}</dt><dd><span class="num ltr">${Te(t.deviation_kwh)}</span> ${a("קוט״ש")}</dd>`}
      </dl>
      <div data-preview-message>${t.message}</div>
    </div>`:d}renderReading(){const t=(e,s)=>{this[e]=s,e!=="note"&&(this.fieldErrors={...this.fieldErrors,[e]:""},this.schedule())};return n`<sw-dialog open heading=${a("קריאה ידנית")} data-reading-dialog @close=${e=>{e.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="fld"><label for="rw">${a("תאריך ושעה")}</label>
          <div class="inp ${this.fieldErrors.when?"err":""}"><input id="rw" type="datetime-local" lang=${Ct()} data-reading-when max=${$s(new Date)} .value=${this.when} @input=${e=>t("when",e.target.value)} /></div>
          ${this.fieldMsg("when")}</div>
        <div class="fld"><label for="rv">${a("קריאת המונה")}</label>
          <div class="inp ${this.fieldErrors.value?"err":""}"><input id="rv" data-reading-value inputmode="decimal" autocomplete="off" dir="ltr" .value=${this.value} @input=${e=>t("value",e.target.value)} />
            <select data-reading-unit aria-label=${a("יחידה")} @change=${e=>{this.unit=e.target.value,this.schedule()}}>
              ${jn.map(e=>n`<option value=${e.id} ?selected=${e.id===this.unit}>${e.label}</option>`)}</select></div>
          ${this.ratio===1?d:n`<div class="hint" data-reading-face>${a("כמו שכתוב על המונה")}</div>`}
          ${this.fieldMsg("value")}</div>
        <div class="fld wide"><label for="rn">${a("הערה (לא חובה)")}</label><div class="inp"><input id="rn" data-reading-note maxlength="500" .value=${this.note} @input=${e=>t("note",e.target.value)} /></div></div>
        <div class="wide">${this.readingPreview()}</div>
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error>${this.error}</div>`:d}
      </div>
      <sw-button slot="footer" variant="primary" data-reading-save ?disabled=${this.busy} @click=${()=>void this.save()}>${a("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${a("ביטול")}</sw-button>
    </sw-dialog>`}renderCalibrate(){const t=this.anchors(),e=this.preview,s=this.log?.first_calibration_date??"",r=(i,o)=>{this[i]=o,this.fieldErrors={...this.fieldErrors,[i]:""},this.schedule()};return n`<sw-dialog open heading=${a("כיול מונה")} data-calibrate-dialog @close=${i=>{i.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="hint wide">${a("מהתאריך: קריאה פיזית = מקדם × מונה המערכת + הפרש. חיובים שהופקו לא משתנים.")}</div>
        <div class="fld"><label for="cd">${a("בתוקף מ-")}</label>
          <div class="inp ${this.fieldErrors.date?"err":""}"><input id="cd" type="date" lang=${Ct()} data-cal-date min=${s} .value=${this.date} @input=${i=>r("date",i.target.value)} /></div>
          ${this.fieldMsg("date")}</div>
        <div class="fld"><label for="cf">${a("מקדם")}</label>
          <div class="inp ${this.fieldErrors.factor?"err":""}"><input id="cf" data-cal-factor inputmode="decimal" dir="ltr" .value=${this.factor} @input=${i=>r("factor",i.target.value)} /></div>
          ${this.fieldMsg("factor")}</div>
        <div class="fld wide"><span class="lbl">${a("הפרש")}</span>
          <sw-segmented label=${a("הפרש")} value=${this.mode} @change=${i=>{this.mode=i.detail.value,this.schedule()}}
            .options=${[{value:"anchor",label:a("לפי קריאה ידנית"),disabled:!t.length,attrs:{"data-cal-mode":"anchor"}},{value:"offset",label:a("הזנה ידנית"),attrs:{"data-cal-mode":"offset"}}]}></sw-segmented></div>
        ${this.mode==="anchor"?n`<div class="fld wide"><label for="ca">${a("קריאה")}</label>
              <div class="inp ${this.fieldErrors.anchor?"err":""}"><select id="ca" data-cal-anchor @change=${i=>r("anchor",i.target.value)}>
                ${t.map(i=>n`<option value=${i.id} ?selected=${i.id===this.anchor}>${me(i.read_at)} · ${re(i.value_kwh)} ${a("קוט״ש")}</option>`)}</select></div>
              ${this.fieldMsg("anchor")}</div>`:n`<div class="fld wide"><label for="co">${a("הפרש (קוט״ש)")}</label>
              <div class="inp ${this.fieldErrors.offset?"err":""}"><input id="co" data-cal-offset inputmode="decimal" dir="ltr" .value=${this.offset} @input=${i=>r("offset",i.target.value)} /></div>
              ${this.fieldMsg("offset")}</div>`}
        <div class="fld wide"><label for="cn">${a("הערה (לא חובה)")}</label><div class="inp"><input id="cn" data-cal-note maxlength="500" .value=${this.note} @input=${i=>this.note=i.target.value} /></div></div>
        ${this.previewError?n`<div class="alert warn wide" role="status" data-cal-preview="error">${this.previewError}</div>`:e?n`<div class="pv wide" data-cal-preview><div>${a("מ-")}<span class="num">${$e(e.effective_date)}</span>: ${a("מקדם")} <span class="num">${e.factor}</span>, ${a("הפרש")} <span class="num ltr">${Te(e.offset_kwh)}</span> ${a("קוט״ש")}</div></div>`:d}
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error>${this.error}</div>`:d}
      </div>
      <sw-button slot="footer" variant="primary" data-cal-save ?disabled=${this.busy} @click=${()=>void this.save()}>${a("שמירה")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${a("ביטול")}</sw-button>
    </sw-dialog>`}renderUndo(){const t=this.kind==="undo-reading",e=t?this.log?.items.find(i=>i.id===this.targetId):void 0,s=t?void 0:this.log?.calibrations.find(i=>i.id===this.targetId),r=e?n`${a("הקריאה")} <span class="num">${re(e.value_kwh)}</span> ${a("קוט״ש מ-")}<span class="num">${me(e.read_at)}</span>`:s?n`${a("הכיול מ-")}<span class="num">${$e(s.effective_date)}</span>`:"";return n`<sw-dialog open heading=${t?a("ביטול קריאה ידנית"):a("ביטול כיול")} data-undo-dialog @close=${i=>{i.stopPropagation(),this.close()}}>
      <div class="form">
        <div class="wide">${r} ${a("תבוטל ותישאר ברשימה כמבוטלת.")}</div>
        <div class="fld wide"><label for="ur">${a("סיבה (לא חובה)")}</label><div class="inp"><input id="ur" data-undo-reason maxlength="300" .value=${this.reason} @input=${i=>this.reason=i.target.value} /></div></div>
        ${this.error?n`<div class="alert err wide" role="alert" data-dialog-error>${this.error}</div>`:d}
      </div>
      <sw-button slot="footer" variant="danger" data-undo-confirm ?disabled=${this.busy} @click=${()=>void this.undo()}>${t?a("ביטול הקריאה"):a("ביטול הכיול")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.close()}>${a("חזרה")}</sw-button>
    </sw-dialog>`}render(){return this.kind==="reading"?this.renderReading():this.kind==="calibrate"?this.renderCalibrate():this.kind==="undo-reading"||this.kind==="undo-calibration"?this.renderUndo():d}};j.styles=[Tt,Xa,X`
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
    `];R([y()],j.prototype,"meterId",2);R([y({type:Number})],j.prototype,"ratio",2);R([y({attribute:!1})],j.prototype,"log",2);R([y()],j.prototype,"kind",2);R([y()],j.prototype,"targetId",2);R([y()],j.prototype,"presetFactor",2);R([y()],j.prototype,"presetAnchor",2);R([c()],j.prototype,"when",2);R([c()],j.prototype,"value",2);R([c()],j.prototype,"unit",2);R([c()],j.prototype,"note",2);R([c()],j.prototype,"preview",2);R([c()],j.prototype,"previewError",2);R([c()],j.prototype,"error",2);R([c()],j.prototype,"fieldErrors",2);R([c()],j.prototype,"busy",2);R([c()],j.prototype,"date",2);R([c()],j.prototype,"mode",2);R([c()],j.prototype,"anchor",2);R([c()],j.prototype,"factor",2);R([c()],j.prototype,"offset",2);R([c()],j.prototype,"reason",2);j=R([A("elec-reading-dialogs")],j);const Za=t=>t?.unit_id?`u:${t.unit_id}`:t?.floor_id?`f:${t.floor_id}`:"";function Qa(t,e){const s=t.slice(2);if(t.startsWith("u:")){const r=e.units.find(i=>i.id===s);return r?{floor_id:r.floor_id,unit_id:r.id}:{floor_id:null,unit_id:null}}return{floor_id:t.startsWith("f:")&&e.floors.some(r=>r.id===s)?s:null,unit_id:null}}const al=t=>({name:t.name,place:"",main:!1,ratio:"1",suggestPlace:Za(t.place),suggestMain:t.main}),An=t=>!!t.suggestPlace,il=t=>An(t)||t.suggestMain,rl=t=>({...t,place:t.suggestPlace||t.place,main:t.main||t.suggestMain,suggestPlace:"",suggestMain:!1});function Ln(t){const e=/^\s*(\d+(?:[.,]\d+)?)\s*(?:\/\s*(\d+(?:[.,]\d+)?)\s*)?$/.exec(t);if(!e)return null;const s=Number(e[1].replace(",","."))/(e[2]?Number(e[2].replace(",",".")):1);return Number.isFinite(s)&&s>0&&s<=1e4?Math.round(s*1e4)/1e4:null}function Ns(t){return t.already_meter_id?"connected":t.blocked?"blocked":"new"}const Bn=t=>t.confidence!=="high"||t.counter.value==null||!["ok","none"].includes(t.link.state),nl=(t,e)=>e==="doubt"?Ns(t)==="new"&&Bn(t):Ns(t)===e,ol=(t,e)=>{const s=e.trim().toLocaleLowerCase();return!s||[t.name,t.already_name,t.model,t.area_name,t.counter.ref].some(r=>(r??"").toLocaleLowerCase().includes(s))};function ll(t,e){const s=new Map,r=i=>`${i.medium}|${i.name.trim().toLocaleLowerCase()}`;for(const[i,o]of Object.entries(e))for(const l of o)s.set(r({medium:i,name:l}),(s.get(r({medium:i,name:l}))??0)+1);for(const i of t)s.set(r(i),(s.get(r(i))??0)+1);return new Map(t.map(i=>[i.ref,De(i.name,(s.get(r(i))??0)>1?[i.name]:[]).error]))}function dl(t,e,s,r,i){return{ref:t.counter.ref,medium:t.medium,name:e.name.trim(),...Qa(e.place,s),ratio:t.ratio_included||t.medium==="water"?1:Ln(e.ratio)??1,main:e.main,accept_no_reading:r,seen:i?.value!=null?i.raw:null}}const cl=t=>[...t].sort((e,s)=>xa(e)-xa(s)),xa=t=>t.ok?t.warnings.length?1:2:0,hl=t=>new Set(t.items.filter(e=>e.status==="failed").map(e=>e.ref)),Fn=(t,e)=>Math.max(1,Math.ceil(t/Math.max(1,e))),pl=(t,e,s)=>{const r=Math.min(Math.max(1,e),Fn(t.length,s));return t.slice((r-1)*s,r*s)};function bs(t,e){return Array.from({length:Math.ceil(t.length/e)},(s,r)=>t.slice(r*e,(r+1)*e))}async function qn(t,e){const s={items:[],created:0,existing:0,failed:0};let r=!1;for(const[i,o]of t.entries())try{if(r)throw new Error("not sent");const l=await e(o);s.items.push(...l.items),s.created+=l.created,s.existing+=l.existing,s.failed+=l.failed}catch(l){if(!i)throw l;r=!0,s.items.push(...o.map(h=>({ref:h.ref,status:"failed",meter_id:null,problem:"not_saved"}))),s.failed+=o.length}return s}const gs=200,Hn={found:()=>Ot("energy/connect"),places:()=>Ot("energy/connect/places"),check:async t=>{const e=[];for(const s of bs(t,gs))e.push(...(await ae("energy/connect/check",{items:s})).items);return e},save:t=>qn(bs(t,gs),e=>ae("energy/connect",{items:e})),addClocks:async t=>{let e=0;for(const s of bs(t,gs))e+=(await ae("energy/connect/clocks",{meter_ids:s})).completed;return e}},Un=Ra(()=>Us(()=>import("./connect-mock-D00R7pVc.js"),[],import.meta.url)),Vn=ja(async()=>(await Un()).demoConnect,{}),Be=()=>Ls()?Hn:Vn,ul=()=>Be().found(),Wn=()=>Be().places(),ml=t=>Be().check(t),fl=t=>Be().save(t),vl=t=>Be().addClocks(t),Kn={waiting:a("מחכה לקריאה הראשונה"),communication_error:a("אין תקשורת עם המונה"),serial_mismatch:a("המספר הסידורי שונה מזה שהוגדר"),model_mismatch:a("דגם המונה שונה מזה שהוגדר"),identity_error:a("לא הצלחנו לזהות את המונה"),format_detection_pending:a("המונה עדיין מזוהה, נסו שוב בקרוב"),read_error:a("חלק מהקריאות נכשלו"),unknown:a("מצב הקריאה לא ידוע")},Ja=t=>t==="ok"||t==="none"?"":Kn[t],Gn={no_reading:a("אין קריאה כרגע"),periodic:a("מתאפס בכל יום או חודש"),resets:a("מתאפס מדי פעם"),phase_only:a("נמצא רק מונה של פאזה אחת"),tariff_only:a("נמצא רק מונה של תעריף אחד"),several_counters:a("במכשיר יש כמה מונים"),no_device:a("לא ידוע לאיזה מכשיר הוא שייך"),no_device_class:a("סוג המונה לא מוגדר"),no_state_class:a("לא ברור אם המונה מצטבר")};function $l(t){return Ja(t.link.state)||(t.counter.value==null?a("אין קריאה כרגע"):t.confidence==="high"?"":t.reasons.map(e=>Gn[e]).find(Boolean)??a("כדאי לבדוק שזה המונה הנכון"))}const Yn={exists:a("המונה כבר מחובר"),duplicate_ref:a("המונה נבחר פעמיים"),source_missing:a("המונה לא נמצא יותר"),name_taken:a("יש כבר מונה בשם הזה"),place_missing:a("המיקום שנבחר לא נמצא יותר"),no_reading:a("אין קריאה כרגע"),reading_changed:a("הקריאה ירדה מאז הבדיקה. בדקו שוב"),sensor_missing:a("אחת המדידות של המונה לא נמצאה"),sensor_unsuitable:a("אחת המדידות של המונה לא מתאימה"),ratio_included:a("הקריאות כבר כוללות את מקדם השנאי"),ratio_not_supported:a("למונה מים אין מקדם שנאי"),water_off:a("מודול המים כבוי"),water_denied:a("אין לכם הרשאה לנהל מוני מים"),not_saved:a("השמירה נכשלה. נסו שוב"),returned_energy:a("זה מונה של אנרגיה שחוזרת לרשת")},Xn={no_reading:a("יחובר בלי קריאה"),resets:a("מתאפס מדי פעם"),no_device_class:a("סוג המונה לא מוגדר"),power_mismatch:a("ההספק לא מתאים לזרם. בדקו את מקדם השנאי")},ti=t=>t?Yn[t]??a("המונה לא מתאים לחיבור"):"";function bl(t){const e=t.problems[0]??t.warnings[0];if(!e)return"";const s=e==="no_reading"?Ja(t.link.state):"";return s||(t.problems.length?ti(e):Xn[e]??"")}const Ea={power:a("הספק"),current:a("זרם"),voltage:a("מתח"),power_factor:a("מקדם הספק"),frequency:a("תדר"),reactive_power:a("הספק ריאקטיבי"),apparent_power:a("הספק מדומה"),energy_export:a("אנרגיה חוזרת")};function gl(t){if(t.medium==="water")return{short:a("מונה מים"),full:""};const e=Object.keys(Ea).filter(o=>t.sensors.some(l=>l.role===o)).map(o=>Ea[o]);if(!e.length)return{short:a("צריכה בלבד"),full:""};const s=new Set(t.sensors.map(o=>o.slot).filter(o=>o&&/^[123]$/.test(o))).size,r=[s>1?a("{n} פאזות",{n:s}):"",t.tariffs.length>1?a("{n} תעריפים",{n:t.tariffs.length}):""].filter(Boolean),i=t.sensors.length;return{short:[i===1?a("צריכה ומדידה אחת"):a("צריכה ועוד {n} מדידות",{n:i}),...r].join(" · "),full:e.join(", ")}}function Zn(t){const e=new Set(t.floors.map(s=>s.building_id)).size>1;return t.floors.map(s=>({label:e?`${s.building_name} · ${s.name}`:s.name,options:[{key:`f:${s.id}`,label:a("{floor}, משותף",{floor:s.name})},...t.units.filter(r=>r.floor_id===s.id).map(r=>({key:`u:${r.id}`,label:Aa(r.kind,r.label)}))]}))}function wl(t,e){const s=t.startsWith("u:")?e.units.find(i=>i.id===t.slice(2)):void 0,r=e.floors.find(i=>i.id===(s?s.floor_id:t.slice(2)));return r?s?`${Aa(s.kind,s.label)} · ${r.name}`:r.name:""}function yl(t){const e=Ns(t);return e==="connected"?a("מחובר"):e==="blocked"?ti(t.blocked):""}var Qn=Object.defineProperty,Jn=Object.getOwnPropertyDescriptor,Q=(t,e,s,r)=>{for(var i=r>1?void 0:r?Jn(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Qn(e,s,i),i};const je={reporting:a("מדווח"),stale:a("לא מדווח"),paused:a("מושהה")},Ts={reporting:"c-ok",stale:"c-warn",paused:"c-mut"},Ma={hours:a("24 שעות"),days:a("30 ימים"),months:a("12 חודשים")},to={install:a("התקנה"),reset:a("איפוס"),replace:a("החלפת מונה"),source_change:a("שינוי מקור")};function eo(t,e){if(!t.length)return n`<div class="mut">${a("אין נתונים לתקופה")}</div>`;const o=Math.max(...t.map($=>$.value),1)*1.15,l=588/t.length,h=Math.min(l*.64,24),u=Math.ceil(t.length/12),p=t.reduce(($,_,k)=>_.value>t[$].value?k:$,0),f=La();return n`<svg class="chart" viewBox="0 0 ${640} ${170}" role="img" aria-label=${e} data-chart>
    ${D`<line x1=${26} x2=${614} y1=${148} y2=${148} class="grid" />`}
    ${t.map(($,_)=>{const k=Math.max($.value>0?2:0,$.value/o*126),ut=Ba(_,l,640,26,f)+(l-h)/2,W=_===t.length-1;return D`<rect class=${W?"bar hi":"bar"} x=${ut} y=${148-k} width=${h} height=${k} rx="3"><title>${$.label}: ${it($.value)}</title></rect>
        ${_%u===0||W?D`<text x=${ut+h/2} y=${164} text-anchor="middle">${$.label}</text>`:d}
        ${W||_===p?D`<text x=${ut+h/2} y=${143-k} text-anchor="middle" class="val">${Math.round($.value)}</text>`:d}`})}
  </svg>`}let V=class extends Mr{constructor(){super("days"),this.live=new rs(this),this.points=[],this.log=null,this.logError="",this.dlgDetail=null,this.newName="",this.otherNames=[],this.nameError="",this.finalReading="",this.startReading="0",this.note="",this.replaceError="",this.places=null,this.newPlace="",this.newMain=!1,this.placeError="",this.replacePv=null,this.replaceOk=!1}fetchDetail(){return Mi(this.meterId)}beforeLoad(){this.log?.meter_id!==this.meterId&&(this.log=null)}afterLoad(){this.loadSeries(),this.loadLog()}async fetchSeries(t,e,s,r){let i=await Oi(this.meterId,e,s,r);return t==="months"&&(i=so(i)),()=>{this.points=i}}titles(t){return{heading:mt(t).primary,subheading:mt(t).secondary}}texts(){return{loadError:a("לא ניתן לטעון את המונה"),retry:a("נסה שוב")}}async loadLog(){const t=this.meterId;try{const e=await mn(t);if(t!==this.meterId)return;this.log=e,this.logError=""}catch(e){t===this.meterId&&(this.logError=tt(e))}}openReadingsDialog(t){this.dlgDetail=t.detail,this.dlg=t.detail.kind}async onReadingsSaved(t){this.log=t.detail,this.fire("changed"),await this.refresh(),this.loadSeries()}label(t){const e=new Date(t.t);return this.range==="hours"?Wa(t.t).slice(0,2):this.range==="months"?`${e.getMonth()+1}/${String(e.getFullYear()).slice(2)}`:String(e.getDate())}async toggleStatus(){const t=this.detail;if(!(!t||this.busy)){this.busy=!0,this.actionError="";try{await(t.status==="paused"?Si(t):Ci(t)),this.fire("changed"),await this.load()}catch(e){this.actionError=tt(e)}finally{this.busy=!1}}}async confirmRemove(){const t=this.detail;if(!(!t||this.busy)){this.busy=!0,this.actionError="";try{await Pi(t),this.dlg="",this.fire("changed"),this.fire("close")}catch(e){this.actionError=tt(e)}finally{this.busy=!1}}}openRename(){const t=this.detail;t&&(this.newName=t.name,this.nameError="",this.otherNames=[],this.dlg="rename",this.updateComplete.then(()=>window.setTimeout(()=>{const e=this.renderRoot.querySelector("[data-rename-input]");e?.focus(),e?.select()},80)),js().then(e=>this.otherNames=e.filter(s=>s.id!==t.id).map(s=>s.name)).catch(()=>{}))}async rename(){const t=this.detail;if(!t||this.busy)return;const e=De(this.newName,this.otherNames);if(e.name&&e.name.toLocaleLowerCase()===t.name.trim().toLocaleLowerCase()&&e.name===t.name)return void(this.dlg="");if(e.error)return void(this.nameError=e.error);this.busy=!0,this.nameError="";try{await zi(t,e.name),this.dlg="",this.fire("changed"),await this.refresh()}catch(s){s instanceof St&&s.code==="revision_conflict"?(this.nameError=a("מישהו אחר שינה את המונה בינתיים. הנתונים רועננו, בדקו את השם ושמרו שוב."),await this.refresh()):this.nameError=tt(s)}finally{this.busy=!1}}openPlace(){const t=this.detail;t&&(this.newPlace=Za(t.place),this.newMain=!!t.main,this.placeError="",this.dlg="place",Wn().then(e=>this.places=e,e=>this.placeError=tt(e)))}async savePlace(){const t=this.detail;if(!(!t||!this.places||this.busy)){this.busy=!0,this.placeError="";try{await Ni(t,{...Qa(this.newPlace,this.places),main:this.newMain}),this.dlg="",this.fire("changed"),await this.refresh()}catch(e){this.placeError=tt(e),e instanceof St&&e.code==="revision_conflict"&&await this.refresh()}finally{this.busy=!1}}}get ratio(){return this.detail?.ratio||1}faceHint(t){if(this.ratio===1)return"";const e=Or(t,this.ratio);return e==null?a("כמו שכתוב על המונה"):a("כמו שכתוב על המונה. אחרי יחס {ratio}: {kwh} קוט״ש",{ratio:this.ratio,kwh:re(e)})}openReplace(){this.finalReading=this.detail?.reading_kwh!=null?String(Math.round(this.detail.reading_kwh/this.ratio*1e3)/1e3):"",this.startReading="0",this.note="",this.replaceError="",this.replacePv=null,this.replaceOk=!1,this.dlg="replace"}replaceInput(t,e){this[t]=e,t!=="note"&&(this.replacePv=null,this.replaceOk=!1)}async replace(){const t=this.detail,e=Number(this.finalReading),s=Number(this.startReading);if(!(!t||this.busy)){if(this.finalReading.trim()===""||!Number.isFinite(e)||e<0)return void(this.replaceError=a("צריך להזין קריאה סופית תקינה"));if(this.startReading.trim()===""||!Number.isFinite(s)||s<0)return void(this.replaceError=a("צריך להזין קריאת התחלה תקינה"));if(this.replacePv?.needs_confirm&&!this.replaceOk)return void(this.replaceError=a("צריך לאשר שבדקתם את הקריאה הסופית"));this.busy=!0,this.replaceError="";try{if(!this.replacePv){this.replacePv=await Ti(t,{final_reading_kwh:e,start_reading_kwh:s});return}this.detail=await Di(t,{final_reading_kwh:e,start_reading_kwh:s,note:this.note.trim()||void 0,confirm:this.replacePv.needs_confirm&&this.replaceOk}),this.dlg="",this.fire("changed")}catch(r){const i=r instanceof St&&r.code==="replacement_needs_confirm"?r.body.details?.preview:void 0;i&&(this.replacePv=i,this.replaceOk=!1),this.replaceError=tt(r)}finally{this.busy=!1}}}startJump(t){const e=s=>re(s==null?null:s/(t?.ratio||1));return(t?.added_kwh??0)<0?a("המונה מראה עכשיו {shown}, פחות מקריאת ההתחלה {start}. בדקו שהקלדתם את המספר שכתוב על המונה.",{shown:e(t?.shown_kwh),start:e(t?.reading_kwh)}):a("המונה מראה עכשיו {shown}, וקריאת ההתחלה היא {start}. ההפרש יתווסף לצריכה: {kwh} קוט״ש.",{shown:e(t?.shown_kwh),start:e(t?.reading_kwh),kwh:it(t?.added_kwh)})}replacePreview(){const t=this.replacePv;if(!t)return d;const e=t.final,s=e?e.effect==="allocation"?a("הקריאה הסופית תוסיף {kwh} קוט״ש למונה הישן, מהדיווח האחרון ({from}) ועד ההחלפה.",{kwh:it(e.added_kwh),from:me(e.from)}):e.reason==="below_counter"?a("הקריאה הסופית נמוכה מהקריאה האחרונה במערכת ({kwh} קוט״ש). היא תישמר להשוואה בלבד ולא תתווסף צריכה.",{kwh:it(e.last_reading_kwh)}):a("הקריאה הסופית תישמר להשוואה בלבד ולא תתווסף צריכה (אין קריאה אחרונה ברורה של המונה במערכת)."):a("בלי קריאה סופית לא תתווסף צריכה למונה הישן.");return n`<div class="alert ${t.needs_confirm?"warn":"info"} wide" role="status" data-replace-preview=${t.needs_confirm?"confirm":"ok"}>
      <div>
        <div data-replace-preview-main>${s}</div>
        ${e?.typical_daily_kwh!=null?n`<div class="mut" data-replace-typical>${a("יום טיפוסי בחודש האחרון: {kwh} קוט״ש. הצפוי לפער הזה: {exp} קוט״ש.",{kwh:it(e.typical_daily_kwh),exp:it(e.expected_kwh)})}</div>`:d}
        ${t.warnings.map(r=>n`<div data-replace-warning=${r.code}><b>${r.code==="outlier"?a("הצריכה שתתווסף גבוהה בהרבה מהשימוש בימים האחרונים. בדקו את הקריאה."):r.code==="start_jump"?this.startJump(t.start):a("המערכת זיהתה איפוס במונה ב-{at} - ייתכן שזו ההחלפה עצמה. קריאה סופית תוסיף את הצריכה פעם שנייה; אפשר להחליף בלי קריאה סופית.",{at:me(r.at)})}</b></div>`)}
        ${t.needs_confirm?n`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${a("בדקתי את הקריאה, להחליף בכל זאת")} @change=${r=>{this.replaceOk=Zs(r),this.replaceError=""}}></sw-checkbox>`:d}
        ${e?.effect==="allocation"?n`<div class="mut" data-replace-undo>${a("אפשר לבטל את הקריאה הסופית תוך {h} שעות ברשימת הקריאות הידניות, כל עוד לא הופק חיוב.",{h:t.undo_window_hours})}</div>`:d}
      </div>
    </div>`}renderBody(t){return n`<div class="body" data-meter-card=${t.id}>
      ${this.renderStatus(t)}
      ${this.renderFacts(t)}
      ${this.renderUse()}
      ${this.renderEpochs(t)}
      ${this.renderReadings()}
      ${this.renderManage(t)}
    </div>`}renderStatus(t){return n`<div class="row"><span class="chip ${Ts[t.status]}" data-meter-status=${t.status}>${je[t.status]}</span>${t.main?n`<span class="chip c-acc nodot" data-meter-main>${a("מונה ראשי")}</span>`:d}${rt()?.mark(t.id)}<span class="sp"></span>${rt()?.allValues(t.id)}</div>`}renderFacts(t){return n`<dl class="kv">
        <dt>${t.place?a("מיקום"):a("אזור")}</dt><dd data-meter-spot>${Ne(t).name??"-"}${t.floor_name?` · ${t.floor_name}`:""}</dd>
        ${t.place&&t.area_name?n`<dt>${a("אזור")}</dt><dd data-meter-area>${t.area_name}</dd>`:d}
        <dt>${a("קריאה נוכחית")}</dt><dd><span class="num">${it(t.reading_kwh)}</span> <span class="mut">${a("קוט״ש")}</span></dd>
        <dt>${a("דיווח אחרון")}</dt><dd><span class="num">${me(t.last_report_at)}</span></dd>
        <dt>${a("יחידה")}</dt><dd>${a("קוט״ש")} · ${a("מונה מצטבר")}</dd>
        ${t.ratio!=null&&t.ratio!==1?n`<dt>${a("מקדם שנאי")}</dt><dd><span class="num" data-meter-ratio>${t.ratio}</span></dd>`:d}
        <dt>${a("בחשבונות")}</dt><dd>${t.accounts.length?t.accounts.join(", "):n`<span class="mut">-</span>`}</dd>
      </dl>`}renderUse(){const t=this.points.map(e=>({label:this.label(e),value:e.kwh}));return n`<div class="row"><h3>${a("צריכה")}</h3><span class="sp"></span>
        ${this.rangeSeg(a("טווח"),e=>Ma[e])}</div>
      ${this.chartError?n`<div class="alert err" role="alert">${a("לא ניתן לטעון את גרף הצריכה")}</div>`:eo(t,a("גרף צריכה, {range}",{range:Ma[this.range]}))}`}renderEpochs(t){return n`<h3>${a("תקופות מונה")}</h3>
      <div class="list" data-epochs>${t.epochs.map(e=>n`<div class="li"><div class="grow"><div class="t1">${to[e.reason]??e.reason} · <span class="num">${$e(e.started_at)}</span></div>
        <div class="t2 wrap">${a("קריאת התחלה")} <span class="num">${it(e.start_reading_kwh)}</span>${e.ended_at?n` · ${a("עד")} <span class="num">${$e(e.ended_at)}</span>`:""}${e.note?` · ${e.note}`:""}</div></div>${e.ended_at?d:n`<span class="chip acc nodot">${a("פעיל")}</span>`}</div>`)}</div>`}renderReadings(){return n`<elec-meter-readings .log=${this.log} error=${this.logError} ?canManage=${this.canManage} @open-dialog=${t=>this.openReadingsDialog(t)}></elec-meter-readings>`}renderManage(t){return n`${this.actionError?n`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>`:d}
      ${this.canManage?this.actionsRow({rename:a("שינוי שם"),place:a("מיקום"),replace:a("החלפת מונה"),pause:t.status==="paused"?a("חידוש"):a("השהיה"),remove:a("הסרה"),pauseDisabled:this.busy,onRename:()=>this.openRename(),onPlace:()=>this.openPlace(),onReplace:()=>this.openReplace(),onPause:()=>void this.toggleStatus(),onRemove:()=>{this.actionError="",this.dlg="remove"}}):d}`}renderDialogs(){const t=!!this.replaceError&&!this.finalReading;return n`
      <sw-dialog ?open=${this.dlg==="remove"} heading=${a("הסרת המונה")} data-meter-remove-dialog @close=${()=>this.dlg=""}>
        <div>${a("המונה יוסר מהרשימה. הנתונים שנאספו יישמרו.")}</div>
        ${this.actionError&&this.dlg==="remove"?n`<div class="alert err" role="alert">${this.actionError}</div>`:d}
        <sw-button slot="footer" variant="danger" data-meter-remove-confirm ?disabled=${this.busy} @click=${()=>void this.confirmRemove()}>${a("הסרה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="rename"} heading=${a("שינוי שם המונה")} data-meter-rename-dialog @close=${()=>this.dlg=""}>
        ${(()=>{const e=De(this.newName,this.otherNames);return e.name===this.detail?.name&&(e.duplicate=!1),n`<div class="fld">
            <label for="rn">${a("שם המונה")}</label>
            <div class="inp ${this.nameError?"err":""}"><input id="rn" data-rename-input autocomplete="off" aria-invalid=${this.nameError?"true":"false"} aria-describedby="rn-msg" .value=${this.newName}
              @input=${r=>{this.newName=r.target.value,this.nameError=""}}
              @keydown=${r=>{r.key==="Enter"&&(r.preventDefault(),this.rename())}} /></div>
            <div id="rn-msg">
              ${this.nameError?n`<div class="msg" role="alert" data-rename-error>${this.nameError}</div>`:d}
              ${!this.nameError&&e.duplicate?n`<div class="msg" role="alert" data-rename-dup>${Ya}</div>`:d}
              <div class="mut" data-rename-hint>${Jr}</div>
            </div>
          </div>`})()}
        <sw-button slot="footer" variant="primary" data-rename-save ?disabled=${this.busy||De(this.newName,this.otherNames).duplicate&&this.newName.trim()!==this.detail?.name} @click=${()=>void this.rename()}>${a("שמירה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="place"} heading=${a("מיקום המונה")} data-meter-place-dialog @close=${()=>this.dlg=""}>
        <sw-field class="fld" label=${a("יחידה או קומה")}>
          <select id="pl" data-place-select ?disabled=${!this.places} @change=${e=>this.newPlace=e.target.value}>
            <option value="" ?selected=${!this.newPlace}>${this.places?a("בלי מיקום"):a("טוען…")}</option>
            ${this.places?Zn(this.places).map(e=>n`<optgroup label=${e.label}>${e.options.map(s=>n`<option value=${s.key} ?selected=${s.key===this.newPlace}>${s.label}</option>`)}</optgroup>`):d}</select></sw-field>
        <div class="mut">${a("מונה בלי יחידה הוא משותף, למשל מעלית או תאורת מדרגות.")}</div>
        <sw-checkbox data-place-main label=${a("מונה ראשי: מודד גם את המונים שאחריו ולא נספר בסך הכול")} ?checked=${this.newMain} @change=${e=>this.newMain=Zs(e)}></sw-checkbox>
        ${this.placeError?n`<div class="alert err" role="alert" data-place-error>${this.placeError}</div>`:d}
        <sw-button slot="footer" variant="primary" data-place-save ?disabled=${this.busy||!this.places} @click=${()=>void this.savePlace()}>${a("שמירה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="replace"} heading=${a("החלפת מונה")} data-meter-replace-dialog @close=${()=>this.dlg=""}>
        <div class="form">
          <sw-field class="fld" label=${a("קריאה סופית של המונה הישן")} unit=${a("קוט״ש")} hint=${this.faceHint(this.finalReading)}><input id="fr" class=${t?"err":""} aria-invalid=${t?"true":"false"} data-replace-final inputmode="decimal" .value=${this.finalReading} @input=${e=>this.replaceInput("finalReading",e.target.value)} /></sw-field>
          <sw-field class="fld" label=${a("קריאת התחלה של המונה החדש")} unit=${a("קוט״ש")} hint=${this.faceHint(this.startReading)}><input id="sr" data-replace-start inputmode="decimal" .value=${this.startReading} @input=${e=>this.replaceInput("startReading",e.target.value)} /></sw-field>
          <sw-field class="fld wide" label=${a("הערה (לא חובה)")}><input id="nt" data-replace-note .value=${this.note} @input=${e=>this.replaceInput("note",e.target.value)} /></sw-field>
          ${this.replacePreview()}
          ${this.replaceError?n`<div class="alert err wide" role="alert" data-replace-error>${this.replaceError}</div>`:d}
        </div>
        <sw-button slot="footer" variant="primary" data-replace-save ?disabled=${this.busy||!!this.replacePv?.needs_confirm&&!this.replaceOk} @click=${()=>void this.replace()}>${this.replacePv?a("אישור והחלפה"):a("בדיקה לפני החלפה")}</sw-button>
        <sw-button slot="footer" @click=${()=>this.dlg=""}>${a("ביטול")}</sw-button>
      </sw-dialog>
      ${this.dlg==="reading"||this.dlg==="calibrate"||this.dlg==="undo-reading"||this.dlg==="undo-calibration"?n`<elec-reading-dialogs .meterId=${this.meterId} .ratio=${this.ratio} .log=${this.log} .kind=${this.dlg} .targetId=${this.dlgDetail?.id??""} .presetFactor=${this.dlgDetail?.factor??""}
            .presetAnchor=${this.dlgDetail?.anchor??""} @close=${()=>{this.dlg="",this.dlgDetail=null}} @saved=${e=>void this.onReadingsSaved(e)}></elec-reading-dialogs>`:d}`}};V.styles=[Tt,Er,X`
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
    `];Q([c()],V.prototype,"points",2);Q([c()],V.prototype,"log",2);Q([c()],V.prototype,"logError",2);Q([c()],V.prototype,"dlgDetail",2);Q([c()],V.prototype,"newName",2);Q([c()],V.prototype,"otherNames",2);Q([c()],V.prototype,"nameError",2);Q([c()],V.prototype,"finalReading",2);Q([c()],V.prototype,"startReading",2);Q([c()],V.prototype,"note",2);Q([c()],V.prototype,"replaceError",2);Q([c()],V.prototype,"places",2);Q([c()],V.prototype,"newPlace",2);Q([c()],V.prototype,"newMain",2);Q([c()],V.prototype,"placeError",2);Q([c()],V.prototype,"replacePv",2);Q([c()],V.prototype,"replaceOk",2);V=Q([A("elec-meter-card")],V);function so(t){const e=new Map;for(const s of t){const r=new Date(s.t),i=`${r.getFullYear()}-${String(r.getMonth()+1).padStart(2,"0")}-01T00:00:00Z`;e.set(i,(e.get(i)??0)+s.kwh)}return[...e.entries()].map(([s,r])=>({t:s,kwh:Math.round(r*100)/100}))}var ao=Object.defineProperty,io=Object.getOwnPropertyDescriptor,xe=(t,e,s,r)=>{for(var i=r>1?void 0:r?io(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&ao(e,s,i),i};const ro={search:g("חיפוש מונה"),view:g("תצוגה"),cards:g("כרטיסים"),table:g("טבלה"),area:g("אזור"),areas:g("אזורים"),allAreas:g("כל האזורים"),fold:g("כיווץ"),unfold:g("הרחבה"),addMeter:g("הוספת מונה"),loadError:g("לא ניתן לטעון את המונים"),retry:g("נסה שוב")};let Zt=class extends Pr{constructor(){super({viewKey:"sw.elec.meters.view",collapseKey:"sw.elec.meters.collapsed",route:"/infra/electricity/meters",access:F,onAccess:as}),this.live=new rs(this),this.picked=[],this.pickedNames={},this.nameTouched=!1,this.adding=!1,this.addErrors=[]}texts(){return ro}fetchMeters(){return js()}readBuildingFilter(){return Ii()}inBuilding(t,e){return Ri(t.buildings,e)}alsoTag(t){const e=ji(t.buildings,this.building,this.buildingMeta);return e?n`<span class="mut" data-also> · ${e}</span>`:d}areaTree(){return Ai(this.scoped())}inArea(t,e){const s=e.startsWith("floor:")?e.slice(6):"";return s?(t.floor_id??t.floor_name??"_none")===s:Ne(t).id===e}matchesSearch(t,e){return Ga(t).includes(e)||Li(t).includes(e)}flash(t){this.toaster.show(t,{ms:6e3})}openAdd(){this.setParams({connect:"1",add:null,meter:null})}openManual(){this.picked=[],this.pickedNames={},this.nameTouched=!1,this.addErrors=[],this.setParams({add:"1",connect:null,meter:null})}closeAdd(){this.setParams({add:null})}onPick(t){this.picked=t.detail.selected;const e={};for(const s of this.picked)e[s]=this.pickedNames[s]??t.detail.names?.[s]??"";this.pickedNames=e}nameChecks(){return this.picked.map(t=>{const e=[...this.meters.map(s=>s.name),...this.picked.filter(s=>s!==t).map(s=>this.pickedNames[s]??"")];return{id:t,...De(this.pickedNames[t]??"",e)}})}async confirmAdd(){if(!this.picked.length||this.adding)return;this.nameTouched=!0;const t=this.nameChecks();if(t.some(s=>s.error))return;this.adding=!0,this.addErrors=[];const e=await Bi(t.map(s=>({entity_id:s.id,name:s.name})));this.adding=!1,e.added.length&&(await this.load(!1),this.flash(e.added.length===1?g("המונה נוסף"):g("{n} מונים נוספו",{n:e.added.length}))),e.failed.length?(this.addErrors=e.failed.map(s=>s.message),this.picked=e.failed.map(s=>s.entity_id)):(this.picked=[],this.closeAdd())}mainTag(t){return t.main?n`<span class="mut" data-main> · ${g("מונה ראשי")}</span>`:d}statusChip(t){return n`<span class="chip ${Ts[t.status]}" data-status=${t.status}>${je[t.status]}</span>`}statusCellChip(t){return n`<span class="chip" data-tone=${zr(Ts[t.status])} data-status=${t.status}>${je[t.status]}</span>`}staleNote(t){return t.status==="stale"&&t.last_report_at?n` <span class="mut">${g("מ-")}<span class="num">${Wa(t.last_report_at)}</span></span>`:d}openMeter(t){this.setParams({meter:t.id})}renderTiles(){const t=Fi(this.scoped(),rt()?.feeder),e=!Kr(),s=t.several_mains&&e,r=(i,o)=>i!==null||!t.total||t.several_mains&&!s?d:n`<div class="mut">${s?g("טוען…"):o}</div>`;return n`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${g("היום")}</div><div class="v"><span class="num" data-today>${da(e?null:t.today_kwh)}</span><span class="u">${g("קוט״ש")}</span></div>${r(t.today_kwh,g("אין נתון להיום"))}</div>
      <div class="tile"><div class="k">${g("מתחילת החודש")}</div><div class="v"><span class="num" data-month>${da(e?null:t.month_kwh)}</span><span class="u">${g("קוט״ש")}</span></div>${r(t.month_kwh,g("אין נתון לחודש הזה"))}</div>
      <div class="tile"><div class="k">${g("מדווחים")}</div><div class="v"><span class="num" data-count="reporting">${t.reporting}</span><span class="u">${g("מתוך {n}",{n:t.total})}</span></div></div>
      <div class="tile" ?data-warn=${t.stale>0} style=${rt()?"position:relative":d}><div class="k">${g("לא מדווחים")}</div><div class="v" style=${t.stale?"color:var(--sw-warning-text)":""}><span class="num" data-count="stale">${t.stale}</span></div>${t.stale?rt()?.silentTile():d}</div>
    </div>${t.several_mains&&!s?n`<div class="row mut" style="flex-wrap:nowrap" role="status" data-several-mains><sw-icon name="route" size="16" style="flex:none"></sw-icon><span>${g("יש כמה מונים ראשיים. כדי להציג סכום, סדרו מי מזין את מי")}${this.access.manage?n` <a class="lnk" style="display:inline" href=${I.settings("meter-tree")}>${g("סידור המונים")}</a>`:d}</span></div>`:d}`}entityLine(t,e){const s=mt(t).secondary;return s?n`<div class="${e} ent" data-meter-entity title=${g("שם הישות")}>${s}</div>`:d}tableColumns(t){const e=[{key:"name",label:g("שם"),kind:"truncate",cellTitle:s=>[mt(s).primary,mt(s).secondary].filter(Boolean).join(" - "),render:s=>n`<span class="t1">${mt(s).primary}${this.mainTag(s)}</span>${this.entityLine(s,"t2")}`},{key:"area",label:g("אזור"),render:s=>n`${Ne(s).name??"-"}${this.narrow?d:n`<span class="mut"> · ${s.floor_name??""}</span>`}${this.alsoTag(s)}`},{key:"reading",label:g("קריאה נוכחית (קוט״ש)"),kind:"num",render:s=>it(s.reading_kwh)},{key:"today",label:g("היום"),kind:"num",render:s=>it(s.today_kwh)},{key:"month",label:g("מתחילת החודש"),kind:"num",render:s=>it(s.month_kwh)},{key:"status",label:g("מצב"),kind:"status",render:s=>n`${this.statusCellChip(s)}${this.staleNote(s)}${rt()?.mark(s.id)}`}];return t&&!this.narrow&&e.push({key:"accounts",label:g("בחשבונות"),render:s=>s.accounts_count?String(s.accounts_count):n`<span class="mut">-</span>`}),e}renderTable(t){const e=t.some(s=>s.accounts_count!=null);return n`<sw-table class="t card flush scrollx desk-only" data-meters-table .columns=${this.tableColumns(e)} .rows=${t}
      .rowAttrs=${s=>({"data-meter":String(s.id)})} @row-select=${s=>this.openMeter(s.detail.row)}></sw-table>`}renderCards(t){return n`<div class="cards desk-only" data-meters-cards>${t.map(e=>n`<div class="card mcard" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${s=>this.onKey(s,e)}>
      <div class="row"><b>${mt(e).primary}${this.mainTag(e)}</b><span class="sp"></span>${this.statusChip(e)}${rt()?.mark(e.id)}</div>
      ${this.entityLine(e,"mut")}
      <div class="mut">${Ne(e).name??""}${e.floor_name?` · ${e.floor_name}`:""}${this.alsoTag(e)}</div>
      <div class="row" style="align-items:baseline"><span class="big num">${it(e.today_kwh)}</span><span class="mut">${g("קוט״ש היום")}</span><span class="sp"></span><span class="mut num">${it(e.reading_kwh)}</span></div></div>`)}</div>`}renderRows(t){return n`<div class="list phone-only" style="flex-direction:column" data-meters-rows>${t.map(e=>n`<div class="li pick" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${s=>this.onKey(s,e)}>
      <div class="grow"><div class="t1">${mt(e).primary}${this.mainTag(e)}</div>${this.entityLine(e,"t2")}<div class="t2">${Ne(e).name??""}${this.alsoTag(e)} · ${g("היום")} <span class="num">${it(e.today_kwh)}</span> ${g("קוט״ש")}</div></div>
      <div style="text-align:end">${this.statusChip(e)}<div class="t2 num" style="margin-block-start:4px">${it(e.reading_kwh)}</div>${rt()?.mark(e.id)}</div></div>`)}</div>`}renderNames(){return n`<div class="names" data-add-names>
      ${this.nameChecks().map((t,e)=>{const s=t.error&&(this.nameTouched||t.duplicate);return n`<div class="fld">
          <label for="mn${e}">${this.picked.length>1?g("שם המונה {n}",{n:e+1}):g("שם המונה")}</label>
          <div class="inp ${s?"err":""}"><input id="mn${e}" data-add-name=${t.id} autocomplete="off" aria-invalid=${s?"true":"false"} .value=${this.pickedNames[t.id]??""}
            @input=${r=>this.pickedNames={...this.pickedNames,[t.id]:r.target.value}} /></div>
          ${s?n`<div class="msg" role="alert" data-add-name-error>${t.error}</div>`:d}
        </div>`})}
    </div>`}renderConnect(){return this.params.get("connect")!=="1"||!this.access.manage?d:(Us(()=>import("./connect-wizard-D-DGOlHI.js"),__vite__mapDeps([0]),import.meta.url),n`<elec-connect-wizard .taken=${this.meters.map(t=>t.name)} @connected=${()=>void this.load(!1)} @manual=${()=>this.openManual()} @close=${()=>this.setParams({connect:null})}></elec-connect-wizard>`)}renderAdd(){const t=this.params.get("add")==="1"&&this.access.manage;return n`${this.renderConnect()}<sw-dialog ?open=${t} wide heading=${g("הוספת מונה")} data-add-dialog @close=${()=>this.closeAdd()}>
      ${t?n`<elec-meter-picker mode="register" multi .selected=${this.picked} @change=${e=>this.onPick(e)}></elec-meter-picker>`:d}
      ${t&&this.picked.length?this.renderNames():d}
      ${this.addErrors.length?n`<div class="errs" data-add-errors>${this.addErrors.map(e=>n`<div class="alert err" role="alert">${e}</div>`)}</div>`:d}
      <sw-button slot="footer" variant="primary" data-add-confirm ?disabled=${!this.picked.length||this.adding||this.nameChecks().some(e=>e.duplicate)} @click=${()=>void this.confirmAdd()}>${g("הוספה")}${this.picked.length>1?` (${this.picked.length})`:""}</sw-button>
      <sw-button slot="footer" data-add-cancel @click=${()=>this.closeAdd()}>${g("ביטול")}</sw-button>
    </sw-dialog>`}frame(t,e){return n`<div data-elec="meters" data-state=${t} aria-busy=${t==="loading"?"true":d} style=${t==="ready"?"display:flex;flex-direction:column;gap:14px":d}>${e}</div>`}renderForbidden(){return n`<sw-state-panel state="forbidden" data-elec="meters" data-state="forbidden"></sw-state-panel>`}skeletonRow(t){return n`<div class="row" style="padding:10px 0">${t}</div>`}renderEmpty(t){return n`<sw-state-panel icon="bolt" state="empty" heading=${g("אין מונים עדיין")}>${t}</sw-state-panel>`}renderNoResults(){return n`<sw-state-panel icon="bolt" state="empty" compact heading=${g("לא נמצאו מונים")} data-no-results></sw-state-panel>`}renderCard(t){return n`<elec-meter-card .meterId=${t} ?canManage=${this.access.manage} @close=${()=>this.setParams({meter:null})} @changed=${()=>void this.load(!1)}></elec-meter-card>`}};Zt.styles=[Tt,Sr,X`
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
    `,Cr,X`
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
    `,is];xe([c()],Zt.prototype,"picked",2);xe([c()],Zt.prototype,"pickedNames",2);xe([c()],Zt.prototype,"nameTouched",2);xe([c()],Zt.prototype,"adding",2);xe([c()],Zt.prototype,"addErrors",2);Zt=xe([A("elec-meters-page")],Zt);const fe=["alert_voltage_nominal","alert_voltage_pct","alert_spread_pct","alert_spread_min_a","alert_pf_min_pct","alert_pf_min_kva","alert_gap_pct","alert_gap_min_kw","alert_start_minutes","alert_end_minutes","alert_keep_months"],Ue=(t,e)=>{const s=new URLSearchParams(Object.entries(e).filter(r=>!!r[1]));return s.size?`${t}?${s}`:t},Pe=t=>Number(t??NaN);function Oa(t){const e=s=>{const r=t.ranges?.[`energy.${s}`];return Array.isArray(r)?[Pe(r[0]),Pe(r[1])]:[Pe(r?.min),Pe(r?.max)]};if(t.values["energy.alert_voltage_nominal"]===void 0)throw new St(501,{code:"not_ready",user_message:"",retryable:!1,correlation_id:"",details:{}});return{values:Object.fromEntries(fe.map(s=>[s,Pe(t.values[`energy.${s}`])])),ranges:Object.fromEntries(fe.map(s=>[s,e(s)])),editable:fe.every(s=>!!t.editable?.[`energy.${s}`])}}const ws="meters.",no={control:t=>Ot(Ue("energy/control",{building:t})),measured:()=>Ot("energy/measurements"),lines:t=>Ot(Ue("energy/control/lines",{hours:"48",building:t})),history:t=>Ot(Ue("energy/control/history",{meter_ids:t.meter_ids.join(","),key:t.key,slots:t.slots.join(","),range:t.range})),alerts:t=>Ot(Ue("energy/control/alerts",{state:t.state,kind:t.kind,limit:String(t.limit),before:t.before})),tree:()=>Ot("energy/meter-tree"),saveTree:(t,e)=>Qs("energy/meter-tree",{revision:t,items:e}),limits:async()=>Oa(await Ot("energy/settings")),messages:async()=>{try{const{policies:t}=await Ot("notify/policies"),e=t.filter(s=>s.source.startsWith(ws));return e.length?Object.fromEntries(e.map(s=>[s.source.slice(ws.length),{enabled:s.enabled,revision:s.revision}])):null}catch(t){if(t instanceof St&&t.status===403)return null;throw t}},saveMessage:async(t,e,s)=>{const r=await Qs(`notify/policies/${ws}${t}`,{enabled:e,base_revision:s});return{enabled:r.enabled,revision:r.revision}},saveLimits:async t=>Oa(await qi("energy/settings",Object.fromEntries(Object.entries(t).map(([e,s])=>[`energy.${e}`,s]))))},oo=Ra(()=>Us(()=>import("./control-mock-BnZ7A-IB.js"),__vite__mapDeps([0]),import.meta.url)),lo=ja(async()=>(await oo()).demoControl(),{}),ue=()=>Ls()?no:lo,ei=t=>t instanceof St&&t.status===501,si={demo:"הדמיה בלבד, הנתונים בדויים",views:"תצוגות",v_power:"הספק",v_reactive_power:"הספק היגבי",v_apparent_power:"הספק מדומה",v_power_factor:"מקדם הספק",v_voltage:"מתח",v_current:"זרם",v_frequency:"תדר",v_energy_import:"מונה צריכה",v_energy_export:"מונה הזרמה לרשת",s_power:"הספק",s_reactive_power:"היגבי",s_apparent_power:"מדומה",s_power_factor:"מקדם",s_voltage:"מתח",s_current:"זרם",s_frequency:"תדר",s_energy_import:"מונה",s_energy_export:"הזרמה",g_power:"הספק",g_phases:"פאזות",g_energy:"אנרגיה",g_quality:"איכות",m_power:"הספק",m_voltage:"מתח",m_current:"זרם",m_power_factor:"מקדם הספק",r_hour:"שעה",r_day:"יום",r_week:"שבוע",r_month:"חודש",calc:"מחושב",calcShort:"מחושב",cap:"קיבולי",ind:"השראותי",capacitive:"קיבולי",inductive:"השראותי",pfNoLoad:"אין עומס, ולכן אין מקדם הספק",st_alert:"עם התראה",st_never:"מעולם לא ספר",al_silent:"לא מדווח",al_voltage:"מתח חריג",al_spread:"אי־איזון",al_pf:"מקדם נמוך",al_gap:"הפרש בלוח",al_never:"מעולם לא ספר",ph_silent:"לא מדווח",ph_voltage:"מתח חריג",ph_spread:"אי־איזון",ph_pf:"מקדם נמוך",ph_gap:"הפרש בלוח",ph_never:"לא ספר",at_silent:"לא מדווח",at_voltage:"מתח {slot}: {v} V",at_spread:"זרם לא מאוזן בין הפאזות: {v}%",at_pf:"מקדם הספק {v}",at_gap:"הפרש של {v}% מול המונים שתחתיו",oneSilent:"מונה אחד בלי קריאה עכשיו",someSilent:"{n} מונים בלי קריאה עכשיו",at_never:"מונה הצריכה על 0 מאז שהותקן",lim_all:"בלי מונים שמעולם לא ספרו",lim_silent:"אין קריאה יותר מ־{n} דקות",lim_voltage:"מתחת {lo} או מעל {hi} V",lim_spread:"מעל {pct}%, מ־{a} אמפר",lim_pf:"מתחת {pf}, בעומס של ממש",lim_gap:"מעל {gap}% מעומס הלוח",lim_never:"כדאי לבדוק חיווט",allFaults:"כל ההתראות",neverHint:"אם היחידה בשימוש, כדאי לבדוק את החיווט ואת כיוון המשנה.",since:"מאז {t}",sinceStart:"מאז ההתקנה",noAlerts:"אין התראות",noCustomer:"בלי לקוח",neverRead:"עוד לא נקרא",agoS:"לפני {n} שנ׳",agoM1:"לפני דקה",agoM:"לפני {n} דק׳",whySilent:"אין קריאה מ־{time}",whyOld:"הקריאה האחרונה ישנה, מ־{time}",lastWas:"הערך האחרון: {v}",noRead:"אין קריאה",noReads:"אין קריאות",places:"אזורים",allPlaces:"כל האזורים",fold:"סגירה",unfold:"פתיחה",summary:"סיכום",loadNow:"הספק עכשיו",load24:"הספק ב־24 השעות האחרונות",peakAt:"שיא ב־24 שעות: {v} ב־{time}",partSilentOne:"חלקי, מונה אחד בלי קריאה עכשיו",partSilent:"חלקי, {n} מונים בלי קריאה עכשיו",useToday:"צריכה היום",moreThan:"{n}% יותר מאתמול עד השעה הזאת",lessThan:"{n}% פחות מאתמול עד השעה הזאת",sameAs:"כמו אתמול עד השעה הזאת",outOf:"מתוך {n}",answering:"מדווחים",wall:"כל המונים לפי מצב",alerts:"התראות",search:"מונה, יחידה או לקוח",searchShort:"חיפוש",values:"קבוצת ערכים",groupBy:"קיבוץ",by_floor:"לפי קומה",by_type:"לפי סוג יחידה",by_board:"לפי לוח",stateFilter:"מצב",anyState:"כל המצבים",look:"תצוגה",asList:"רשימה",asTiles:"כל המונים יחד",found:"נמצאו {n}",noMatch:"אין מונים שמתאימים לסינון",clearFilters:"ניקוי הסינון",meter:"מונה",state:"מצב",readAt:"נקרא",last24:"24 שעות",today:"היום",yesterday:"אתמול",month:"מתחילת החודש",spreadV:"אי־איזון מתח",spreadA:"אי־איזון זרם",contd:"המשך",metersN:"{n} מונים",metersOne:"מונה אחד",ofMeters:"{n} מתוך {all} מונים",tl_power:"הספק, kW",tl_phases:"הפאזה העמוסה, A",tl_energy:"היום, קוט״ש",backAll:"חזרה",prevMeter:"המונה הקודם",nextMeter:"המונה הבא",readAgo:"נקרא {t}",parts:"חלקי הדף",noLoad:"אין עומס עכשיו",triSay:"הספק {p} קילוואט, היגבי {q}, מדומה {s}",byPhase:"ערכים לפי פאזה",whole:"כל המונה",spreadShort:"אי־איזון {v}",balance:"איזון",curByPhase:"אי־איזון זרם",voltRange:"מתח בטווח",gapUnder:"הפרש מהמונים שתחתיו",metric:"ערך",range:"טווח",min:"מינימום",avg:"ממוצע",max:"מקסימום",now:"עכשיו",minToMax:"מינימום עד מקסימום",limit:"גבול {v}",feeds:"מוזן מ",model:"דגם",address:"כתובת",chartSay:"מינימום {min}, מקסימום {max}",maxAt:"מקס׳ {v}",minAt:"מינ׳ {v}",between:"בין {a} ל־{b}",takeOut:"הסרת {name}",addMeter:"הוספת מונה",pctPeak:"% מהשיא",compareSay:"השוואת מונים",pickMeters:"אין מונים להשוואה",pickHint:"אפשר לבחור עד {n} מונים.",gap:"הפרש",treeFrom:"לפי ההגדרה איזה מונה מזין איזה",gapWhat:"עומס הלוח פחות סכום המונים שתחתיו: הפסדים, וצרכנים בלי מונה",badUnder:"{n} לבדיקה",badUnder1:"מונה אחד שתחתיו לבדיקה",badUnderN:"{n} מונים שתחתיו לבדיקה",onBoard:"במונה הלוח",sumUnder:"סכום המונים שתחתיו",toMeter:"לדף המונה",allBoards:"כל הלוחות",whyLate:"הקריאה מתעכבת, האחרונה ב־{time}",late:"הקריאה מתעכבת",oldAt:"קריאה מ־{time}",lateAt:"מתעכב, {time}",updated:"עודכן ב־{t}",noPower:"המונים האלה לא מודדים הספק",noToday:"אין נתון להיום",severalMains:"יש כמה מונים ראשיים. כדי להציג סכום, סדרו מי מזין את מי",arrange:"סידור המונים",noHistory:"עוד לא נאספה היסטוריה",historyOff:"ההיסטוריה עוד לא זמינה במערכת הזאת",historyFailed:"ההיסטוריה לא נטענה",notPlaced:"עוד לא הוגדר מי מזין אותם",others:"מונים נוספים",noBoard:"ישירות מהמונה הזה",mains:"מונים ראשיים",noTree:"עוד לא הוגדר איזה מונה מזין איזה",noTreeHint:"מגדירים פעם אחת, והמערכת מציעה שיוך לכל מונה. אחרי זה מוצגים כאן התרשים וההפרש בכל לוח.",noTreeAsk:"אפשר לבקש ממנהל המערכת להגדיר את זה.",setTree:"להגדרה",changeTree:"שינוי",leftOne:"מונה אחד עוד לא שויך",leftN:"{n} מונים עוד לא שויכו",forM:"נמשך {n} דק׳",forM1:"נמשך דקה",forH:"נמשך {n} שע׳",forH1:"נמשך שעה",forD:"נמשך {n} ימים",noPast:"אין התראות שהסתיימו",openNow:"עכשיו",endedOnes:"הסתיימו",older:"ישנות יותר",changeLimits:"שינוי הגבולות",allNow:"הערכים עכשיו",off:"בקרת המונים עוד לא זמינה",offHint:"השרת של המערכת הזאת עוד לא מספק את הנתונים לדף. שאר דפי החשמל עובדים כרגיל.",toMeters:"לדף המונים",failed:"הנתונים לא נטענו",noMeters:"אין עדיין מונים",noMetersHint:"מחברים מונים בדף המונים, והם יופיעו כאן עם כל הערכים.",noMetersAsk:"אפשר לבקש ממנהל המערכת לחבר מונים.",stoodStill:"הרענון נכשל. הנתונים מ־{t}",cutOff:"אין כרגע קשר לתשתית. הערכים האחרונים מ־{t}",treeTitle:"איזה מונה מזין איזה",allPlaced:"כל המונים שויכו",notPlacedShort:"לא שויכו",notPlacedYet:"עוד לא שויכו",takeAll:"קבלת כל ההצעות ({n})",takeOffer:"קבלת ההצעה",offer:"הצעה: {name}",sg_only_main:"המונה הראשי היחיד בבניין",sg_main_name:"לפי השם של המונה הראשי",sg_unit_kind:"לפי סוג היחידה",sg_floor:"לפי הקומה",sg_shared:"מונה של מערכת משותפת",fromOutside:"הזנה ראשית",boards:"לוחות ומונים ראשיים",otherMeters:"שאר המונים",feederOf:"מי מזין את {name}",fedBy:"מוזנים מ־",notChosen:"בחירה",pickedOne:"נבחר מונה אחד",pickedN:"נבחרו {n} מונים",pickMany:"בחירת כמה מונים",pickSome:"סמנו את המונים",pickDone:"סיום הבחירה",changesOne:"שינוי אחד עוד לא נשמר",changesN:"{n} שינויים עוד לא נשמרו",treeConflict:"ההגדרה השתנתה בינתיים. הרשימה עודכנה, והשינויים שלך עוד לא נשמרו.",treeCycle:"המונים האלה מזינים זה את זה במעגל: {names}",paused:"מושהה",save:"שמירה",saved:"נשמר",undo:"ביטול השינויים",offSettings:"השרת של המערכת הזאת עוד לא תומך בהגדרה הזאת.",alertsTitle:"התראות מונים",sendMessage:"הודעה",whoGets:"למי ואיך נשלחות ההודעות",timing:"זמנים",timingHint:"אחרי כמה זמן התראה נפתחת ונסגרת",allowed:"בין {min} ל־{max}",all:"הכול",nothingFound:"לא נמצא מונה",minutes:"דק׳",months:"חודשים",set_silent:"לפי הגדרת הזמן לאי דיווח",set_spread:"הפרש הזרם בין הפאזות",set_pf:"מקדם הספק נמוך",set_gap:"ההפרש בין לוח למונים שהוא מזין",set_never:"המונה לא ספר מאז שחובר",f_voltage_nominal:"מתח תקין",f_voltage_pct:"חריגה מותרת",f_spread_pct:"הפרש מותר",f_spread_min_a:"החל מזרם של",f_pf_min_pct:"לא פחות מ־",f_pf_min_kva:"החל מעומס של",f_gap_pct:"הפרש מותר",f_gap_min_kw:"החל מעומס של",f_start_minutes:"נפתחת אחרי",f_end_minutes:"נסגרת אחרי",f_keep_months:"נשמרת במשך",counterNow:"קריאה נוכחית",kwh:"קוט״ש",view_live:"עכשיו, גרפים וצריכה",view_care:"קריאות, כיול וניהול",mid_charts:"גרפים וצריכה",allValues:"לכל הערכים",noLive:"אין ערכים חיים למונה הזה",noLiveHint:"אפשר לחבר אותם באשף הוספת המונים.",gone:"המונה לא נמצא",meters:"מונים",loadTitle:"הספק עכשיו",of_main:"מונה ראשי",hasAlert:"התראה: {name}",moreAlerts:"{name} ועוד {n}",inTwo:"בשני חשבונות",inMany:"ב־{n} חשבונות",data:"תקשורת ודגם",b_name:"מגדל הגפן",n_house:"ועד הבית",acc_shared:"שטחים משותפים",t_business:"מסחרי 2026",t_home:"ביתי 2026",t_shared:"שטחים משותפים 2026",w_address:"מגדל הגפן, {unit}",ep_note:"המונה הוחלף בשיפוץ החנות",rd_note:"קריאה לפני הכיול",by_name:"רוני, תחזוקה",n_new1:"לוחות סולאריים",n_new2:"משאבת כיבוי",fl_p1:"חניון",fl_f0:"קומת קרקע",fl_roof:"גג",floorN:"קומה {n}",ty_board:"לוח חשמל",ty_shop:"חנות",ty_office:"משרד",ty_apt:"דירה",ty_room:"חדר מלון",ty_ev:"חניה",ty_store:"מחסן",ty_shared:"שטח משותף",unit:"{type} {n}",family:"משפחת {name}",hotel:"מלון הגפן",n_main:"לוח ראשי",n_b_shop:"לוח מסחר",n_b_office:"לוח משרדים",n_b_a:"לוח דירות א׳",n_b_b:"לוח דירות ב׳",n_b_hotel:"לוח מלון",n_b_park:"לוח חניון",n_b_shared:"לוח ציבורי",n_chill1:"צ׳ילר 1",n_chill2:"צ׳ילר 2",n_air:"יחידות אוויר",n_lift1:"מעלית 1",n_lift2:"מעלית 2",n_pumps:"משאבות מים",n_fans:"מפוחי חניון",n_lights:"תאורה ציבורית",n_lobby:"לובי",n_comm:"חדר תקשורת",names:"אלון,ברק,גלעד,דרור,הדר,ורדי,זוהר,חרמון,טל,ירדן,כרמל,לביא,מור,נחל,סלע,ערבה,פלג,צור,קשת,רותם,שקד,תמר,אורן,בשן,גפן,דקל,הראל,ארז,ניר,אגוז,רימון,שחר,אשל,דולב,תבור",shops:"מאפיית השחר,קפה הכיכר,אופטיקה בהיר,מרקט ליד הבית,מכבסת הצוק,פרחי הגיא,ספרי הנמל,גלידה בשדרה",offices:"קו אדריכלים,נתיב ייעוץ,רימון הנדסה,מעוף שיווק,תבור רואי חשבון,אלומה תוכנה,דגן ביטוח,,שביט מדיה",w_main:"מונה ראשי של מתחם המגורים, המסחר והמלונאות, הזנה צפונית מתחנת השנאה",w_shop:"חנות 1 ו־1א׳ (מאוחדות) עם מחסן קירור אחורי וגלריה",w_customer:"מאפיית השחר והבנים מסחר, ייבוא ושיווק (2019) בע״מ",w_short:"א׳",w_code:"QF-GF-03/B-EXT.RETAIL_0003"},ai=Ui("en","i18n/meter-control","en");Vi("i18n/meter-control",{he:si,en:ai});const m=(t,e)=>As((Hi(["en"])==="en"?ai[t]:void 0)??si[t],e),ii=["1","2","3"],co=t=>t?Date.parse(t):null,_l=t=>Object.fromEntries(t.values.filter(e=>e.key!=="tariff").map(e=>[Ks(e.key,e.slot??""),{value:e.value,state:e.state==="stale"&&t.state==="reporting"?"old":e.state,reason:e.reason,readAt:co(e.read_at),last:e.state==="ok"?e.value:e.last_value}])),ho=["voltage","current","power","reactive_power","apparent_power","power_factor"],po={value:null,state:"missing",reason:null,readAt:null,last:null},Ks=(t,e="")=>`${t}:${e}`,ns=(t,e,s="")=>t.values[Ks(e,s)]??po,kl=(t,e,s="")=>ns(t,e,s).value;function xl(t,e){const s=ii.map(o=>uo(t,e,o));if(s.some(o=>o===null))return null;const r=s,i=r.reduce((o,l)=>o+l,0)/r.length;return i<=0?null:Math.max(...r.map(o=>Math.abs(o-i)))/i*100}const ri=t=>t.status==="reporting"&&ns(t,"power").state==="late",ni=t=>t.status==="reporting"&&ns(t,"power").state==="old",Ds=t=>t.state==="late"||t.state==="old",uo=(t,e,s="")=>{const r=ns(t,e,s);return Ds(r)?r.last:r.value},Sa=["silent","voltage","spread","pf","gap","never"],El=(t,e)=>e.filter(s=>s.parent===t.id),mo=t=>Object.keys(t.values).some(e=>!e.startsWith("energy")),Ml=t=>ii.filter(e=>ho.some(s=>t.values[Ks(s,e)]));function Ol(t,e){return t.status==="paused"?"paused":t.status==="stale"?"silent":e[0]?e[0].kind==="never"?"never":"alert":ri(t)?"late":ni(t)?"old":"ok"}function Sl(t,e,s,r=[]){const i=new Map;for(const l of t)i.set(e(l),[...i.get(e(l))??[],l]);const o=l=>r.includes(l)?r.indexOf(l):r.length;return[...i.entries()].sort((l,h)=>o(l[0])-o(h[0])).map(([l,h])=>({id:l,label:s(l),meters:h}))}function Cl(t,e){const s=Math.max(2,Math.floor(e)),r=[];let i=[];const o=()=>{i.length&&r.push(i),i=[]};for(const l of t){let h=!1,u=0;for(;u<l.meters.length;){for(i.length>=s-1&&o(),i.push({kind:"head",id:l.id,label:l.label,count:l.meters.length,more:h});u<l.meters.length&&i.length<s;)i.push({kind:"meter",meter:l.meters[u]}),u+=1;h=!0}}return o(),r}const Ca=t=>t.toLowerCase().replace(/["'\u05f3\u05f4]/g,"").replace(/\s+/g," ").trim();function fo(t,e){const s=Ca(t.filter(Boolean).join(" "));return Ca(e).split(" ").every(r=>s.includes(r))}function Pl(t,e,s,r,i,o=i*2){const l=Math.max(1,Math.floor(e/r)),h=Math.max(1,Math.floor(s/i));for(let p=Math.min(l,Math.max(1,Math.ceil(t/h)));p<=l;p+=1){const f=Math.ceil(t/p);if(f<=h&&s/f<=o)return{cols:p,rows:f,per:t}}const u=Math.min(l,Math.max(1,Math.ceil(t/h)));return{cols:u,rows:Math.min(h,Math.ceil(t/u)),per:Math.min(t,u*h)}}const vo={power:2,reactive_power:2,apparent_power:2,power_factor:2,voltage:1,current:1,frequency:2,energy_import:2,energy_export:2},$o={power:"kW",reactive_power:"kvar",apparent_power:"kVA",power_factor:"",voltage:"V",current:"A",frequency:"Hz",energy_import:"kWh",energy_export:"kWh"},Pa=new Map;function Ae(t,e){if(t===null)return"–";let s=Pa.get(e);s||Pa.set(e,s=new Intl.NumberFormat("en-US",{minimumFractionDigits:e,maximumFractionDigits:e}));const r=s.format(Math.abs(t));return t<0&&Number(r.replace(/,/g,""))!==0?`−${r}`:r}const Is=(t,e)=>Ae(t==="power_factor"&&e!==null?Math.abs(e):e,vo[t]),zl=t=>Ae(t,t===null||Math.abs(t)>=1e3?0:Math.abs(t)>=10?1:2),Nl=["hour","day","week","month"];function bo(t){let e=null,s=null,r=0,i=0;for(const o of t){if(o.v===null)continue;const l=o.lo??o.v,h=o.hi??o.v;(!e||l<e.v)&&(e={t:o.t,v:l}),(!s||h>s.v)&&(s={t:o.t,v:h}),r+=o.v,i+=1}return e&&s?{min:e,max:s,avg:r/i}:null}function go(t,e,s=4){const i=(e-t||Math.abs(e)||1)/s,o=10**Math.floor(Math.log10(i)),l=[1,2,2.5,5,10].map(u=>u*o).find(u=>u>=i)??i,h=[];for(let u=Math.floor(t/l)*l;u<=e+l*.999;u+=l)h.push(Number(u.toFixed(6)));return h}const Rt=36e5,Ve=24*Rt;function wo(t,e,s){const r=e-t,i=s<88?1:Math.max(2,Math.floor(s/58)),o=[];if(r<=2*Ve){const u=[Rt/6,Rt/2,Rt,2*Rt,3*Rt,6*Rt,12*Rt].find(f=>r/f<=i)??Ve,p=Math.max(1,u/Rt);for(let f=new Date(t).setMinutes(0,0,0);f<=e;f+=Math.min(u,Rt))f>=t&&new Date(f).getHours()%p===0&&o.push(f);return o}const l=[1,2,3,5,7,10].find(u=>r/(u*Ve)<=i)??10,h=new Date(e);for(let u=0;u<r/Ve;u+=l){const p=new Date(h.getFullYear(),h.getMonth(),h.getDate()-u).getTime();p>=t&&o.unshift(p)}return o}function Tl(t){const e=new Map(t.map(r=>[r.id,r])),s=new Set(t.map(r=>r.parent));return r=>{const i=e.get(r);return i&&(i.parent??(i.placed||s.has(r)?null:void 0))}}function ys(t,e){const[s,r]=[t[0],t.at(-1)];if(!s||!r)return;const i=t.length>1?(r.t-s.t)/(t.length-1):0;let o=s;for(const l of t)Math.abs(l.t-e)<Math.abs(o.t-e)&&(o=l);return Math.abs(o.t-e)<=Math.max(15e4,i)?o:void 0}const yo=X`
  :host {
    --mc-1: color-mix(in oklab, var(--sw-circuit-1) 95%, black);
    --mc-2: color-mix(in oklab, var(--sw-circuit-2) 85%, black);
    --mc-3: color-mix(in oklab, var(--sw-circuit-6) 86%, black);
    --mc-4: color-mix(in oklab, var(--sw-circuit-4) 93%, black);
    --mc-soft: color-mix(in oklab, var(--sw-text-3) 60%, transparent);
  }
`,Dl=X`
  background: var(--sw-surface);
  border: thin solid var(--sw-border);
  border-radius: var(--sw-r-lg);
  box-shadow: var(--sw-shadow-2), inset 0 0.06rem 0 var(--sw-highlight);
  -webkit-backdrop-filter: var(--sw-glass-blur-sheet);
  backdrop-filter: var(--sw-glass-blur-sheet);
`,Il=X`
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
`;var _o=Object.defineProperty,ko=Object.getOwnPropertyDescriptor,ct=(t,e,s,r)=>{for(var i=r>1?void 0:r?ko(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&_o(e,s,i),i};const za=t=>String(t).padStart(2,"0"),Ie=t=>`${za(new Date(t).getHours())}:${za(new Date(t).getMinutes())}`,ts=t=>`${new Date(t).getDate()}.${new Date(t).getMonth()+1}`,Na=1728e5;let et=class extends Nt{constructor(){super(...arguments),this.lines=[],this.refs=[],this.unit="",this.label="",this.digits=1,this.from=0,this.to=1,this.zero=!1,this.band=!1,this.marks=!1,this.small=!1,this.w=0,this.h=0,this.hot=-1}connectedCallback(){super.connectedCallback(),this.ro=new ResizeObserver(([t])=>{const e=Math.round(t?.contentRect.width??0),s=Math.round(t?.contentRect.height??0);(e!==this.w||s!==this.h)&&(this.w=e,this.h=s)}),this.ro.observe(this)}disconnectedCallback(){this.ro?.disconnect(),super.disconnectedCallback()}get base(){return this.lines.reduce((t,e)=>e.points.length>t.length?e.points:t,[])}move(t,e,s){const r=this.base;if(!r.length)return;const i=this.from+(t-this.getBoundingClientRect().left-e)/s*(this.to-this.from);let o=0;r.forEach((l,h)=>{Math.abs(l.t-i)<Math.abs((r[o]?.t??0)-i)&&(o=h)}),this.hot=o}onKey(t){const e=this.base.length,s={ArrowLeft:-1,ArrowRight:1,Home:-e,End:e}[t.key];s===void 0||!e||(t.preventDefault(),this.hot=Math.min(e-1,Math.max(0,(this.hot<0?e-1:this.hot)+s)))}render(){const{w:t,h:e}=this;if(t<60||e<40)return n`<div class="box"></div>`;const s=v=>Ae(v,this.digits),r=this.lines.flatMap(v=>v.points.filter(E=>E.v!==null).flatMap(E=>[E.v,...this.band&&E.lo!==void 0?[E.lo,E.hi]:[]])).concat(this.refs.map(v=>v.v));let i=r.length?Math.min(...r):0,o=r.length?Math.max(...r):1;this.zero&&(i=Math.min(0,i)),o-i<1e-6&&(o=i+(Math.abs(i)*.02||1));const l=go(i,o,Math.max(2,Math.min(5,Math.floor(e/44))));i=Math.min(i,l[0]??i),o=Math.max(o,l.at(-1)??o);const h=Math.max(0,...l.map(v=>(String(v).split(".")[1]??"").length)),u=l.map(v=>Ae(v,Math.min(2,h))),p=this.lines.filter(v=>v.tone!=="soft").length>1,f=Math.max(...u.map(v=>v.length))*6.4+10,$=p&&t>420?Math.min(t*.2,Math.max(...this.lines.map(v=>v.name.length))*7+18):10,_=Math.max(4,Math.floor(($-18)/7)),k=this.marks?20:10,ut=20,W=t-f-$,Vt=e-k-ut,q=v=>f+(v-this.from)/(this.to-this.from)*W,K=v=>k+(1-(v-i)/(o-i))*Vt,Wt=this.lines[0],G=Wt?bo(this.band?Wt.points:Wt.points.map(({t:v,v:E})=>({t:v,v:E}))):null,he=v=>v.reduce((E,H)=>(H.v===null?E.push([]):E.at(-1).push(H),E),[[]]).filter(E=>E.length),Ee=(v,E)=>v.map((H,Fe)=>`${Fe?"L":"M"}${q(H.t).toFixed(1)} ${K(E(H)).toFixed(1)}`).join(""),os=(v,E)=>[...v].reverse().map(H=>`L${q(H.t).toFixed(1)} ${K(E(H)).toFixed(1)}`).join(""),Me=this.lines.filter(v=>v.tone!=="soft"),Ft=this.gapsOf(this.base.map(v=>({t:v.t,v:Me.some(E=>ys(E.points,v.t)?.v!=null)?0:null}))),x=p&&$>20?this.endNames(K,k,k+Vt):[],Mt=this.hot>=0?this.base[this.hot]:void 0,Oe=Wt&&G?`${this.label}. ${m("chartSay",{min:`${s(G.min.v)} ${this.unit}`,max:`${s(G.max.v)} ${this.unit}`})}`:this.label;return n`<div class="box">
      <svg viewBox="0 0 ${t} ${e}" role="img" tabindex="0" aria-label=${Oe} data-mc-chart
        @pointermove=${v=>this.move(v.clientX,f,W)} @pointerdown=${v=>this.move(v.clientX,f,W)}
        @pointerleave=${()=>this.hot=-1} @blur=${()=>this.hot=-1} @keydown=${v=>this.onKey(v)}>
        <defs><pattern id="none" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="1.6" height="7" fill="var(--sw-border-strong)"></rect></pattern></defs>
        ${l.map((v,E)=>D`<line class="grid" x1=${f} x2=${f+W} y1=${K(v)} y2=${K(v)}></line><text x=${f-8} y=${K(v)+4} text-anchor="end">${u[E]}</text>`)}
        ${wo(this.from,this.to,W).map(v=>D`<text x=${Math.min(f+W-14,Math.max(f+14,q(v)))} y=${e-4} text-anchor="middle">${this.to-this.from<=Na?Ie(v):ts(v)}</text>`)}
        ${Ft.map(v=>D`<rect x=${q(v.from)} y=${k} width=${Math.max(2,q(v.to)-q(v.from))} height=${Vt} fill="url(#none)"></rect>${q(v.to)-q(v.from)>90?D`<text class="name halo" x=${(q(v.from)+q(v.to))/2} y=${k+Vt/2} text-anchor="middle">${m("noReads")}</text>`:d}`)}
        ${[...this.lines].reverse().map(v=>D`<g class=${v.tone==="soft"?"soft":`t${v.tone}`}>
          ${he(v.points).map(E=>D`${this.band&&v.tone!=="soft"&&E[0]?.lo!==void 0?D`<path class="wash" d=${`${Ee(E,H=>H.hi??H.v)}${os(E,H=>H.lo??H.v)}Z`}></path>`:d}
            ${this.small&&v===Wt?D`<path class="wash" d=${`${Ee(E,H=>H.v)}L${q(E.at(-1)?.t??0)} ${K(i)}L${q(E[0]?.t??0)} ${K(i)}Z`}></path>`:d}
            <path class="line" d=${Ee(E,H=>H.v)}></path>`)}
          ${v.tone!=="soft"?he(v.points).slice(-1).map(E=>D`<circle class="dot" r="4.5" cx=${q(E.at(-1)?.t??0)} cy=${K(E.at(-1)?.v)}></circle>`):d}</g>`)}
        ${this.refs.map(v=>D`<line class="ref" x1=${f} x2=${f+W} y1=${K(v.v)} y2=${K(v.v)}></line><text class="mark halo" x=${f+6} y=${K(v.v)-5}>${v.label}</text>`)}
        ${this.marks&&G&&G.max.v-G.min.v>1e-6?D`<g class="t1">${this.mark(q(G.max.t),K(G.max.v),m("maxAt",{v:s(G.max.v)}),-9,f,W)}${this.mark(q(G.min.t),K(G.min.v),m("minAt",{v:s(G.min.v)}),K(G.min.v)+18>k+Vt?-9:16,f,W)}</g>`:d}
        ${x.map(v=>D`<g class="t${v.tone}">${Math.abs(v.y-v.at)>3?D`<path class="cross" d=${`M${f+W+6} ${v.at}L${f+W+13} ${v.y}`}></path>`:d}<text class="name" x=${f+W+15} y=${v.y+4}>${v.name.length>_?`${v.name.slice(0,_-1)}…`:v.name}</text></g>`)}
        ${Mt?D`<line class="cross" x1=${q(Mt.t)} x2=${q(Mt.t)} y1=${k} y2=${k+Vt}></line>${this.lines.map(v=>{const E=ys(v.points,Mt.t);return E?.v==null?d:D`<g class=${v.tone==="soft"?"soft":`t${v.tone}`}><circle class="dot" r="4.5" cx=${q(E.t)} cy=${K(E.v)}></circle></g>`})}`:d}
      </svg>
      ${Mt?this.tip(Mt,q(Mt.t),t,s):d}
    </div>`}mark(t,e,s,r,i,o){const l=s.length*3.4;return D`<circle class="dot" r="4" cx=${t} cy=${e}></circle><text class="mark halo" x=${Math.min(i+o-l,Math.max(i+l,t))} y=${e+r} text-anchor="middle">${s}</text>`}gapsOf(t){const e=[];return t.forEach((s,r)=>{if(s.v!==null)return;const i=r?t[r-1].t:s.t,o=t[r+1]?.t??this.to,l=e.at(-1);l&&l.to>=i?l.to=o:e.push({from:i,to:o})}),e}endNames(t,e,s){const i=this.lines.filter(l=>l.tone!=="soft").map(l=>{const h=[...l.points].reverse().find(u=>u.v!==null)?.v;return{name:l.name,tone:l.tone,at:h==null?s:t(h),y:h==null?s:t(h)}}).sort((l,h)=>l.y-h.y);return i.forEach((l,h)=>{const u=i[h-1];l.y=Math.max(l.y,u?u.y+16:e)}),(i.at(-1)?.y??0)-s>0&&[...i].reverse().forEach((l,h,u)=>{const p=u[h-1];l.y=Math.min(l.y,p?p.y-16:s)}),i}tip(t,e,s,r){const i=this.to-this.from>Na,o=e>s/2?`right:${Math.round(s-e+12)}px`:`left:${Math.round(e+12)}px`;return n`<div class="tip" role="status" style=${o} data-mc-tip>
      <b>${i?`${ts(t.t)} `:""}${Ie(t.t)}</b>
      ${this.lines.map(l=>{const h=ys(l.points,t.t);return n`<i class=${l.tone==="soft"?"soft":`t${l.tone}`}></i><span>${l.name}</span><strong>${h?.v==null?m("noRead"):`${r(h.v)} ${this.unit}`}</strong>
          ${this.band&&this.lines.length===1&&h?.lo!==void 0&&h.hi!==void 0&&h.hi-h.lo>1e-6?n`<small>${m("between",{a:r(h.lo),b:r(h.hi)})}</small>`:d}`})}
    </div>`}};et.styles=[yo,X`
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
    `];ct([y({attribute:!1})],et.prototype,"lines",2);ct([y({attribute:!1})],et.prototype,"refs",2);ct([y()],et.prototype,"unit",2);ct([y()],et.prototype,"label",2);ct([y({type:Number})],et.prototype,"digits",2);ct([y({type:Number})],et.prototype,"from",2);ct([y({type:Number})],et.prototype,"to",2);ct([y({type:Boolean})],et.prototype,"zero",2);ct([y({type:Boolean})],et.prototype,"band",2);ct([y({type:Boolean})],et.prototype,"marks",2);ct([y({type:Boolean,reflect:!0})],et.prototype,"small",2);ct([c()],et.prototype,"w",2);ct([c()],et.prototype,"h",2);ct([c()],et.prototype,"hot",2);et=ct([A("mc-chart")],et);let oi=0;const li=()=>Date.now()+oi,Rl=t=>void(oi=Date.parse(t)-Date.now()),jl=(t,e,s=!1)=>{t.dispatchEvent(new CustomEvent("mc-go",{detail:{patch:e,push:s},bubbles:!0,composed:!0}))},di="/infra/electricity/control",Al=(t={})=>`#${di}${Object.keys(t).length?`?${new URLSearchParams(t).toString()}`:""}`;function Ll(t,e){if(e)return I.meter(t,e);const s=Wi(),r=new URLSearchParams(s.segments[2]==="control"?s.params:void 0);return r.set("meter",t),r.delete("part"),`#${di}?${r.toString()}`}const Bl=t=>m(`v_${t}`),ci=t=>t==="energy_import"||t==="energy_export"?m("kwh"):$o[t],Rs=t=>m(`al_${t}`),xo={silent:"offline",voltage:"bolt",spread:"signal",pf:"activity",gap:"route",never:"power"};function Eo(t){if(t===null)return m("neverRead");const e=Math.max(1,Math.round((li()-t)/1e3));return e<60?m("agoS",{n:e}):e<90?m("agoM1"):e<3600?m("agoM",{n:Math.round(e/60)}):es(t)}function es(t){return new Date(li()).toDateString()===new Date(t).toDateString()?Ie(t):Ie(t)==="00:00"?ts(t):`${ts(t)} ${Ie(t)}`}function Fl(t){const e=Math.max(1,Math.round(t/6e4)),[s,r,i]=e<60?["forM","forM1",e]:e<2880?["forH","forH1",Math.round(e/60)]:["forD","forD",Math.round(e/1440)];return m(i===1?r:s,{n:i})}function ql(t,e){return t.status==="paused"||e===null&&!mo(t)?"":e!==null&&ri(t)?m("lateAt",{time:es(e)}):e!==null&&ni(t)?m("oldAt",{time:es(e)}):Eo(e)}const Hl=t=>t===1?m("partSilentOne"):m("partSilent",{n:t});function _s(t,e){const s=t.readAt?es(t.readAt):"",r=t.readAt===null?m("noRead"):m(t.state==="late"?"whyLate":t.state==="old"||t.reason==="old_reading"?"whyOld":"whySilent",{time:s});return t.last===null?r:`${r}. ${m("lastWas",{v:`${Is(e,t.last)} ${ci(e)}`.trim()})}`}const Ul=(t,e)=>t===null||!e?"–":t>0&&t/e<.005?"<1%":`${Math.round(t/e*100)}%`;function Mo(t,e,s=!1){const r=Ds(t)?t.last:t.value;if(r===null)return n`<span class="num mut" style="color:var(--sw-text-3)" title=${_s(t,e)} aria-label=${_s(t,e)} role="img">–</span>`;const i=Number(Is(e,r).replace(/[^\d.]/g,""))===0,o=ci(e);return s&&e.startsWith("energy")?n`${Mo(t,e)}<span class="u">${o}</span>`:n`<span class="num ${i?"zero":""}" title=${Ds(t)?_s(t,e):d} style="direction:ltr;unicode-bidi:isolate;font-variant-numeric:tabular-nums;white-space:nowrap${i||t.state==="old"?";color:var(--sw-text-3);font-weight:400":""}">${Is(e,r)}${s&&o?n`<span class="u">${o}</span>`:d}</span>`}const Oo={reporting:"ok",stale:"silent",paused:""},Vl=t=>n`<span class="chip ${Oo[t.status]}" data-status=${t.status}>${je[t.status]}</span>`;function So(t){const e=t.filter(s=>s.kind!=="silent");return e[0]?e.length>1?m("moreAlerts",{name:Rs(e[0].kind),n:e.length-1}):Rs(e[0].kind):""}const Wl=(t,e)=>[je[t.status],So(e)].filter(Boolean).join(", "),Kl=(t=!1)=>n`<span class="calc">${m(t?"calcShort":"calc")}</span>`,Gl=()=>parseFloat(getComputedStyle(document.documentElement).fontSize)||16;function Yl(t){switch(t.kind){case"voltage":return m("at_voltage",{slot:t.slot?`L${t.slot}`:"",v:(t.value??0).toFixed(1)});case"spread":return m("at_spread",{v:Math.round(t.value??0)});case"pf":return m("at_pf",{v:(t.value??0).toFixed(2)});case"gap":return m("at_gap",{v:Ae(t.value??0,1)});case"never":return m("at_never");default:return m("at_silent")}}const Xl=t=>t.kind==="never"?m("lim_never"):t.kind==="gap"&&t.missing?t.missing===1?m("oneSilent"):m("someSilent",{n:t.missing}):"";function Zl(t,e=96,s=22){const r=t.flatMap(p=>p.v===null?[]:[p.v]),i=Math.max(...r,0);if(!r.length||i<=0)return n`<svg width=${e} height=${s} aria-hidden="true" style="display:block"><line x1="0" x2=${e} y1=${s-2} y2=${s-2} stroke="var(--sw-border-strong)" stroke-width="1.5" stroke-dasharray=${r.length?"":"2 3"}></line></svg>`;const o=p=>p/(t.length-1)*e,l=p=>s-2-p/i*(s-4);let h="",u=!1;return t.forEach((p,f)=>{p.v===null?u=!1:(h+=`${u?"L":"M"}${o(f).toFixed(1)} ${l(p.v).toFixed(1)}`,u=!0)}),n`<svg width=${e} height=${s} viewBox="0 0 ${e} ${s}" aria-hidden="true" style="display:block">${D`<path d=${h} fill="none" stroke="color-mix(in oklab, var(--sw-circuit-1) 95%, black)" stroke-width="1.5" stroke-linejoin="round"></path>`}</svg>`}const Ql=t=>t.phase==="loading"?n`<sw-state-panel compact state="loading"></sw-state-panel>`:t.phase==="error"?n`<sw-state-panel compact state="error" heading=${m("historyFailed")} hint=${t.error}></sw-state-panel>`:n`<sw-state-panel compact state="empty" icon="activity" heading=${m(t.phase==="off"?"historyOff":"noHistory")}></sw-state-panel>`;class Jl{constructor(e,s){this.host=e,this.selector=s,this.w=0,this.h=0,this.el=null,e.addController(this)}hostConnected(){this.ro=new ResizeObserver(([e])=>{const s=Math.floor(e?.contentRect.width??0),r=Math.floor(e?.contentRect.height??0);s===this.w&&r===this.h||(this.w=s,this.h=r,this.host.requestUpdate())})}hostUpdated(){const e=this.host.shadowRoot?.querySelector(this.selector)??null;e!==this.el&&(this.el&&this.ro?.unobserve(this.el),this.el=e,e&&this.ro?.observe(e))}hostDisconnected(){this.ro?.disconnect(),this.el=null}}const td=["power","phases","energy","quality"];var Co=Object.defineProperty,Po=Object.getOwnPropertyDescriptor,Dt=(t,e,s,r)=>{for(var i=r>1?void 0:r?Po(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Co(e,s,i),i};const zo={silent:[],voltage:["alert_voltage_nominal","alert_voltage_pct"],spread:["alert_spread_pct","alert_spread_min_a"],pf:["alert_pf_min_pct","alert_pf_min_kva"],gap:["alert_gap_pct","alert_gap_min_kw"],never:[]},hi=["alert_start_minutes","alert_end_minutes","alert_keep_months"],No={alert_voltage_nominal:"V",alert_voltage_pct:"%",alert_spread_pct:"%",alert_spread_min_a:"A",alert_pf_min_pct:"",alert_pf_min_kva:"kVA",alert_gap_pct:"%",alert_gap_min_kw:"kW",get alert_start_minutes(){return m("minutes")},get alert_end_minutes(){return m("minutes")},get alert_keep_months(){return m("months")}},pi=new Set(["alert_pf_min_pct"]),To=new Set(hi),ks=(t,e)=>String(pi.has(t)?e/100:e),ze=(t,e)=>e.trim()===""?NaN:pi.has(t)?Math.round(Number(e)*100):Number(e);let ft=class extends Nt{constructor(){super(...arguments),this.bubbleSkin=new Qt(this),this.data=null,this.messages=null,this.phase="loading",this.error="",this.values={},this.sends={},this.saving=!1,this.saveError="",this.saved=!1,this.access=F()}connectedCallback(){super.connectedCallback(),this.stop=as(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}take(t){this.data=t,this.values=Object.fromEntries(fe.map(e=>[e,ks(e,t.values[e])]))}async load(){this.phase="loading";try{const[t,e]=await Promise.all([ue().limits(),ue().messages()]);this.take(t),this.messages=e,this.sends={},this.phase="ready"}catch(t){this.phase=ei(t)?"off":"error",this.error=tt(t)}}problem(t){const e=ze(t,this.values[t]??""),[s,r]=this.data?.ranges[t]??[NaN,NaN];return Number.isNaN(e)||e<s||e>r||To.has(t)&&!Number.isInteger(e)?m("allowed",{min:ks(t,s),max:ks(t,r)}):""}changed(){const t={};for(const e of fe)!this.problem(e)&&ze(e,this.values[e]??"")!==this.data?.values[e]&&(t[e]=ze(e,this.values[e]??""));return t}turned(){return Sa.filter(t=>this.sends[t]!==void 0&&this.messages?.[t]&&this.sends[t]!==this.messages[t]?.enabled)}async save(){const t=this.changed();if(!this.saving){this.saving=!0,this.saveError="",this.saved=!1;try{Object.keys(t).length&&this.take(await ue().saveLimits(t));for(const e of this.turned()){const s=await ue().saveMessage(e,!!this.sends[e],this.messages?.[e]?.revision??0);this.messages={...this.messages??{},[e]:s}}this.sends={},this.saved=!0}catch(e){this.saveError=tt(e)}finally{this.saving=!1}}}field(t){const e=this.problem(t),s=m(`f_${t.slice(6)}`);return n`<sw-field label=${s} unit=${No[t]||d}><input class="ltr ${e?"err":""}" inputmode="decimal" data-limit=${t} aria-label=${s} aria-invalid=${e?"true":"false"} ?disabled=${!this.data?.editable} .value=${this.values[t]??""}
      @input=${r=>{this.saved=!1,this.values={...this.values,[t]:r.target.value}}} />${e?n`<div class="msg" role="alert" slot="message" data-limit-error=${t}>${e}</div>`:d}</sw-field>`}volts(){const[t,e]=[ze("alert_voltage_nominal",this.values.alert_voltage_nominal??""),ze("alert_voltage_pct",this.values.alert_voltage_pct??"")];return Number.isNaN(t)||Number.isNaN(e)?"":`${Math.round(t-t*e/100)}–${Math.round(t+t*e/100)} V`}kind(t){const e=this.messages?.[t],s=t==="voltage"?this.volts():m(`set_${t}`);return n`<div class="r" data-alert-kind=${t}><sw-icon name=${xo[t]} size="20"></sw-icon><div class="who"><b>${Rs(t)}</b><small>${s}</small></div>
      <div class="fields">${zo[t].map(r=>this.field(r))}</div>
      <span class="send">${e?n`<sw-toggle label=${m("sendMessage")} .checked=${this.sends[t]??e.enabled} ?disabled=${this.saving} data-alert-message=${t} @change=${r=>{this.saved=!1,this.sends={...this.sends,[t]:r.detail.checked}}}></sw-toggle>`:d}</span></div>`}render(){if(!this.access.manage)return n`<sw-state-panel state="forbidden" data-elec="meter-alerts" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<sw-state-panel state="loading" data-elec="meter-alerts" data-state="loading"></sw-state-panel>`;if(this.phase==="off")return n`<sw-state-panel state="empty" icon="warning" data-elec="meter-alerts" data-state="off" heading=${m("off")} hint=${m("offSettings")}></sw-state-panel>`;if(this.phase==="error"||!this.data)return n`<sw-state-panel state="error" data-elec="meter-alerts" data-state="error" heading=${m("failed")} hint=${this.error} @action=${()=>void this.load()}></sw-state-panel>`;const t=fe.some(s=>this.problem(s)),e=Object.keys(this.changed()).length>0||this.turned().length>0;return n`<div class="card" data-elec="meter-alerts" data-state="ready"><h3>${m("alertsTitle")}</h3>
      ${Sa.map(s=>this.kind(s))}
      <div class="r" data-alert-kind="common"><sw-icon name="clock" size="20"></sw-icon><div class="who"><b>${m("timing")}</b><small>${m("timingHint")}</small></div><div class="fields">${hi.map(s=>this.field(s))}</div><span class="send"></span></div>
      ${this.saveError?n`<div class="alert err" role="alert" data-save-error>${this.saveError}</div>`:d}
      <div class="foot">${this.messages?n`<a class="btn sm ghost" href="#/system/notifications">${m("whoGets")}</a>`:d}<span class="sp"></span>${this.saved?n`<span class="ok" role="status" data-saved>${m("saved")}</span>`:d}
        <sw-button variant="primary" data-alerts-save ?disabled=${!this.data.editable||t||!e||this.saving} @click=${()=>void this.save()}>${m("save")}</sw-button></div>
    </div>`}};ft.styles=[Tt,X`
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
    `,is];Dt([c()],ft.prototype,"data",2);Dt([c()],ft.prototype,"messages",2);Dt([c()],ft.prototype,"phase",2);Dt([c()],ft.prototype,"error",2);Dt([c()],ft.prototype,"values",2);Dt([c()],ft.prototype,"sends",2);Dt([c()],ft.prototype,"saving",2);Dt([c()],ft.prototype,"saveError",2);Dt([c()],ft.prototype,"saved",2);Dt([c()],ft.prototype,"access",2);ft=Dt([A("elec-settings-meter-alerts")],ft);var Do=Object.defineProperty,Io=Object.getOwnPropertyDescriptor,Ht=(t,e,s,r)=>{for(var i=r>1?void 0:r?Io(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Do(e,s,i),i};const Ta=[{id:"holiday",label:a("חג (כמו שבת)")},{id:"holiday_eve",label:a("ערב חג (כמו שישי)")},{id:"regular",label:a("יום רגיל")}],Da=t=>Va[Ua[new Date(`${t}T12:00:00Z`).getUTCDay()]];let Lt=class extends vt{constructor(){super(...arguments),this.st="loading",this.year=Number(yt().slice(0,4)),this.data=null,this.busy=!1,this.error="",this.note="",this.add={date:"",kind:"holiday",name:""},this.addErr=""}connectedCallback(){super.connectedCallback(),this.load()}async load(){this.st="loading";try{this.data=await w().getCalendar(this.year),this.st="ready"}catch(t){this.error=L(t),this.st=Hs(t)?"forbidden":"error"}}setYear(t){this.year=t,this.note="",this.load()}async run(t){if(!this.busy){this.busy=!0,this.error="";try{const e=await t();this.data=e.year===this.year?e:await w().getCalendar(this.year);const s=e.drafts_to_recalculate??0;this.note=s?s===1?a('טיוטה אחת מושפעת מהשינוי. השינוי יופיע אחרי "חישוב מחדש".'):a('{n} טיוטות מושפעות מהשינוי. השינוי יופיע אחרי "חישוב מחדש".',{n:s}):""}catch(e){this.error=L(e)}finally{this.busy=!1}}}setKind(t,e){if(!this.data)return;const s=this.data.revision;this.run(()=>w().setCalendarDay(t.date,e,t.name_he,s))}restore(t){if(!this.data)return;const e=this.data.revision;this.run(()=>w().removeCalendarDay(t.date,e))}addDay(){const t=this.add;if(this.addErr=at(t.date)?"":a("צריך לבחור תאריך"),this.addErr||!this.data)return;const e=this.data.revision;this.run(async()=>{const s=await w().setCalendarDay(t.date,t.kind,t.name,e);return this.add={date:"",kind:"holiday",name:""},Number(t.date.slice(0,4))!==this.year&&(this.year=Number(t.date.slice(0,4))),s})}render(){const t=F();if(!t.view&&!t.bills&&!t.manage)return n`<div class="page" data-elec="settings-calendar" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה"))}</div>`;if(this.st==="loading")return n`<div class="page" data-elec="settings-calendar" data-state="loading">${_t(5)}</div>`;if(this.st==="forbidden")return n`<div class="page" data-elec="settings-calendar" data-state="forbidden">${P("forbidden","lock",a("אין הרשאה"))}</div>`;if(this.st==="error"||!this.data)return n`<div class="page" data-elec="settings-calendar" data-state="error">${P("error","warning",a("לא ניתן לטעון את הימים המיוחדים"),{label:a("נסה שוב"),run:()=>void this.load()})}</div>`;const e=this.data,s=t.manage,r=e.days;return n`<div class="page" data-elec="settings-calendar" data-state="ready">
      ${this.error?z("err",this.error):d}
      ${this.note?z("info",this.note):d}
      <div class="card ${this.phone?"":"flush"}">
        <div class="hd"><b class="h3">${a("ימים מיוחדים")}</b>
          <div class="row" role="group" aria-label=${a("שנה")}><sw-button variant="ghost" size="sm" iconOnly icon="chevronBack" label=${a("השנה הקודמת")} data-year-prev @click=${()=>this.setYear(this.year-1)}></sw-button><b class="num" data-year>${this.year}</b><sw-button variant="ghost" size="sm" iconOnly icon="chevron" label=${a("השנה הבאה")} data-year-next @click=${()=>this.setYear(this.year+1)}></sw-button></div>
          <span class="sp"></span>
          <sw-segmented label=${a("מקור החגים")} value=${e.generator} ?disabled=${!s||this.busy}
        @change=${i=>{const o=i.detail.value;e.generator!==o&&this.run(()=>w().setCalendarGenerator(o,e.revision,this.year))}}
        .options=${[{value:"israel",label:a("חגי ישראל מחושבים"),attrs:{"data-generator":"israel"}},{value:"none",label:a("ימים ידניים בלבד"),attrs:{"data-generator":"none"}}]}></sw-segmented>
        </div>
        ${r.length?this.phone?n`<div class="list" data-calendar>${r.map(i=>n`<div class="li" data-day=${i.date} data-kind=${i.kind} style="flex-wrap:wrap"><div class="grow"><div class="t1">${i.name_he||i.kind_he}</div><div class="t2">${b(C(i.date))} · ${a("יום {weekday}",{weekday:Da(i.date)})} · ${i.source==="manual"?a("ידני"):a("מחושב")}</div></div>${this.kindCell(i,s)}
                ${s&&i.source==="manual"?n`<sw-button variant="ghost" size="sm" data-restore=${i.date} ?disabled=${this.busy} @click=${()=>this.restore(i)}>${i.generated?a("החזרה לחישוב"):a("הסרה")}</sw-button>`:d}</div>`)}</div>`:n`<sw-table bare static-rows class="t" data-calendar .columns=${this.dayColumns(s)} .rows=${r}
                .rowAttrs=${i=>({"data-day":String(i.date),"data-kind":String(i.kind)})}></sw-table>`:n`<div class="mut" style="padding:0 16px 16px" data-calendar-empty>${a("אין ימים מיוחדים בשנה הזו.")}</div>`}
      </div>
      ${s?n`<div class="card" data-calendar-add><div class="hd"><b class="h3">${a("הוספת יום")}</b></div>
        <div class="form">
          <div class="fld"><label for="cd">${a("תאריך")}</label><input id="cd" type="date" lang=${Ct()} class="ltr ${this.addErr?"err":""}" data-add-date .value=${this.add.date} @change=${i=>{this.add={...this.add,date:i.target.value},this.addErr=""}} />${this.addErr?n`<div class="msg" role="alert">${this.addErr}</div>`:d}</div>
          <div class="fld"><label for="ck">${a("נחשב")}</label><select id="ck" data-add-kind @change=${i=>this.add={...this.add,kind:i.target.value}}>${Ta.map(i=>n`<option value=${i.id} .selected=${i.id===this.add.kind}>${i.label}</option>`)}</select></div>
          <div class="fld wide"><label for="cn">${a("שם (לא חובה)")}</label><input id="cn" data-add-name maxlength="60" .value=${this.add.name} @input=${i=>this.add={...this.add,name:i.target.value}} /></div>
        </div>
        <div class="row" style="margin-block-start:12px"><sw-button variant="primary" data-add-day ?disabled=${this.busy} @click=${()=>this.addDay()}>${a("הוספה")}</sw-button></div></div>`:d}
      <div class="mut">${e.note_he}</div>
    </div>`}dayColumns(t){return[{key:"date",label:a("תאריך"),render:e=>n`<span class="num">${C(e.date)}</span>`},{key:"weekday",label:a("יום"),render:e=>Da(e.date)},{key:"name",label:a("שם"),render:e=>n`<b>${e.name_he||(e.generated?.name_he??"")}</b>`},{key:"kind",label:a("נחשב"),render:e=>this.kindCell(e,t)},{key:"source",label:a("מקור"),kind:"status",render:e=>e.source==="manual"?n`<span class="chip" data-tone="warn" data-nodot>${a("ידני")}</span>`:n`<span class="chip" data-nodot>${a("מחושב")}</span>`},{key:"act",label:"",kind:"actions",render:e=>t&&e.source==="manual"?n`<sw-button variant="ghost" size="sm" data-restore=${e.date} ?disabled=${this.busy} @click=${()=>this.restore(e)}>${e.generated?a("החזרה לחישוב"):a("הסרה")}</sw-button>`:d}]}kindCell(t,e){return e?n`<sw-field part="field"><select aria-label=${a("סוג היום {date}",{date:C(t.date)})} data-kind-select=${t.date} ?disabled=${this.busy} @change=${s=>this.setKind(t,s.target.value)}>${Ta.map(s=>n`<option value=${s.id} .selected=${s.id===t.kind}>${s.label}</option>`)}</select></sw-field>`:n`<span>${t.kind_he}</span>`}};Ht([c()],Lt.prototype,"st",2);Ht([c()],Lt.prototype,"year",2);Ht([c()],Lt.prototype,"data",2);Ht([c()],Lt.prototype,"busy",2);Ht([c()],Lt.prototype,"error",2);Ht([c()],Lt.prototype,"note",2);Ht([c()],Lt.prototype,"add",2);Ht([c()],Lt.prototype,"addErr",2);Lt=Ht([A("elec-settings-calendar")],Lt);var Ro=Object.defineProperty,jo=Object.getOwnPropertyDescriptor,Ut=(t,e,s,r)=>{for(var i=r>1?void 0:r?jo(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Ro(e,s,i),i};const pe=[{key:"raw_retention_days",label:g("קריאות גולמיות"),usage:"raw_bytes",owner:"system"},{key:"interval_retention_months",label:g("נתוני רבע שעה"),usage:"interval_bytes",owner:"system"},{key:"bill_retention_years",label:g("חיובים וקבצי PDF"),usage:"bill_bytes",owner:"system"},{key:"draft_retention_days",label:g("טיוטות שלא הונפקו"),usage:"draft_bytes",owner:"manage"}],Ao={ימים:g("ימים"),חודשים:g("חודשים"),שנים:g("שנים")};let zt=class extends Nt{constructor(){super(...arguments),this.bubbleSkin=new Qt(this),this.data=null,this.phase="loading",this.error="",this.values={},this.saving=!1,this.saveError="",this.saved=!1,this.access=F()}connectedCallback(){super.connectedCallback(),this.stop=as(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){this.phase="loading";try{const t=await Ki();this.data=t,this.values=Object.fromEntries(pe.map(e=>[e.key,String(t[e.key])])),this.phase="ready"}catch(t){this.error=tt(t),this.phase="error"}}editable(t){return!!this.data?.editable[t.key]}problem(t){const e=(this.values[t.key]??"").trim(),s=this.data?.ranges[t.key]??Js[t.key],r=Number(e);return e===""||!Number.isInteger(r)||r<s.min||r>s.max?g("הערך חייב להיות בין {min} ל-{max}",{min:s.min,max:s.max}):""}changed(){const t={};if(!this.data)return t;for(const e of pe){const s=Number(this.values[e.key]);this.editable(e)&&!this.problem(e)&&s!==this.data[e.key]&&(t[e.key]=s)}return t}async save(){const t=this.changed();if(!(!Object.keys(t).length||this.saving)){this.saving=!0,this.saveError="",this.saved=!1;try{this.data=await Gi(t),this.values=Object.fromEntries(pe.map(e=>[e.key,String(this.data[e.key])])),this.saved=!0}catch(e){this.saveError=tt(e)}finally{this.saving=!1}}}render(){if(!this.access.system&&!this.access.manage)return n`<sw-state-panel state="forbidden" data-elec="retention" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<div data-elec="retention" data-state="loading" aria-busy="true" class="card">${[0,1,2,3].map(()=>n`<div class="row" style="padding:12px 0"><div class="skl" style="inline-size:36%"></div><span class="sp"></span><div class="skl" style="inline-size:20%"></div></div>`)}</div>`;if(this.phase==="error"||!this.data)return n`<div data-elec="retention" data-state="error"><sw-state-panel state="error" heading=${g("לא ניתן לטעון את ההגדרות")} hint=${this.error} actionLabel=${g("נסה שוב")} @action=${()=>void this.load()}></sw-state-panel></div>`;const t=this.data,e=pe.reduce((i,o)=>i+(t.usage[o.usage]??0),0),s=Object.keys(this.changed()).length>0,r=pe.some(i=>this.editable(i)&&this.problem(i));return n`<div data-elec="retention" data-state="ready" class="card">
      <div class="list">${pe.map(i=>{const o={...Js[i.key],...t.ranges[i.key]},l=this.editable(i)?this.problem(i):"",h=Number(this.values[i.key]),u=!l&&h!==t[i.key];return n`<div class="rowx" data-retention=${i.key}>
          <div class="grow"><div class="t1">${i.label}</div>
            <div class="t2">${g("{min} עד {max}",{min:o.min,max:o.max})} · ${g("בשימוש")} <span class="num" data-usage>${t.usage[i.usage]==null?"-":ms(t.usage[i.usage])}</span>${u&&i.key!=="draft_retention_days"?n` · ${g("הערכה לערך החדש")} <span class="num" data-estimate>${ms(Yi(i.key,h,t.meter_count))}</span>`:d}</div></div>
          <sw-field class="fld" unit=${Ao[o.unit]??o.unit}><input class="ltr ${l?"err":""}" inputmode="numeric" data-retention-input=${i.key} aria-label=${i.label} aria-invalid=${l?"true":"false"} ?disabled=${!this.editable(i)} .value=${this.values[i.key]??""}
            @input=${p=>{this.saved=!1,this.values={...this.values,[i.key]:p.target.value}}} />
            ${l?n`<div class="msg" role="alert" slot="message" data-retention-error=${i.key}>${l}</div>`:d}</sw-field>
        </div>`})}</div>
      ${this.saveError?n`<div class="alert err" role="alert" style="margin-block-start:12px" data-save-error>${this.saveError}</div>`:d}
      <div class="foot"><span class="mut">${g("נתונים בתוך תקופה של טיוטה פתוחה לא נמחקים.")}</span><span class="mut">${g("סה״כ בשימוש")} <span class="num">${ms(e)}</span></span><span class="sp"></span>
        ${this.saved?n`<span class="ok" role="status" data-saved>${g("נשמר")}</span>`:d}
        <sw-button variant="primary" data-retention-save ?disabled=${!s||r||this.saving} @click=${()=>void this.save()}>${g("שמירה")}</sw-button></div>
    </div>`}};zt.styles=[Tt,X`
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
    `,is];Ut([c()],zt.prototype,"data",2);Ut([c()],zt.prototype,"phase",2);Ut([c()],zt.prototype,"error",2);Ut([c()],zt.prototype,"values",2);Ut([c()],zt.prototype,"saving",2);Ut([c()],zt.prototype,"saveError",2);Ut([c()],zt.prototype,"saved",2);Ut([c()],zt.prototype,"access",2);zt=Ut([A("elec-settings-retention")],zt);const ss=(t,e)=>t.placed||e.has(t.meter_id),ce=(t,e)=>e.has(t.meter_id)?e.get(t.meter_id)??null:t.parent_id,Ia=(t,e)=>t.filter(s=>e.has(s.meter_id)&&(!s.placed||s.parent_id!==ce(s,e))).map(s=>({meter_id:s.meter_id,parent_id:ce(s,e)}));function ui(t,e,s){const r=new Set([s]);for(let i=!0;i;){i=!1;for(const o of t){const l=ce(o,e);l&&r.has(l)&&!r.has(o.meter_id)&&(i=!!r.add(o.meter_id))}}return r}function Lo(t,e,s){const r=new Set(s.flatMap(i=>[...ui(t,e,i)]));return t.filter(i=>!r.has(i.meter_id))}function Bo(t,e){return new Set(t.flatMap(s=>[ce(s,e),s.suggested_parent_id,s.main?s.meter_id:null].filter(r=>!!r)))}function mi(t,e){const s=t.filter(i=>!ss(i,e)),r=new Set(t.map(i=>i.suggested_parent_id));return new Map(s.flatMap(i=>i.suggested_parent_id?[[i.meter_id,i.suggested_parent_id]]:i.main&&r.has(i.meter_id)?[[i.meter_id,null]]:[]))}function Fo(t,e){let s=new Map(e);for(const[r,i]of mi(t,e))(!i||!ui(t,s,r).has(i))&&(s=new Map(s).set(r,i));return s}function qo(t,e){const s=[],r=new Set(t.map(u=>u.meter_id)),i=new Set,o=new Map;for(const u of t){const p=ce(u,e);p&&r.has(p)&&o.set(p,[...o.get(p)??[],u])}const l=(u,p)=>{if(!i.has(u.meter_id)){i.add(u.meter_id),s.push({item:u,depth:p,placed:ss(u,e)});for(const f of o.get(u.meter_id)??[])l(f,p+1)}},h=t.filter(u=>!r.has(ce(u,e)??""));for(const u of h)(ss(u,e)||o.has(u.meter_id))&&l(u,0);for(const u of t)i.has(u.meter_id)||l(u,0);return s}var Ho=Object.defineProperty,Uo=Object.getOwnPropertyDescriptor,wt=(t,e,s,r)=>{for(var i=r>1?void 0:r?Uo(e,s):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(i=(r?l(e,s,i):l(i))||i);return r&&i&&Ho(e,s,i),i};const We="_top",xs=13;let dt=class extends Nt{constructor(){super(...arguments),this.bubbleSkin=new Qt(this),this.data=null,this.phase="loading",this.error="",this.draft=new Map,this.picked=new Set,this.many=!1,this.only="all",this.q="",this.page=1,this.saving=!1,this.note=null,this.access=F()}connectedCallback(){super.connectedCallback(),this.stop=as(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(){this.data||(this.phase="loading");try{this.data=await ue().tree(),this.phase="ready"}catch(t){this.phase=ei(t)?"off":"error",this.error=tt(t)}}nameOf(t){return this.data?.items.find(e=>e.meter_id===t)?.name??""}async save(){const{data:t,saving:e}=this;if(!t||e)return;const s=Ia(t.items,this.draft);if(s.length){this.saving=!0,this.note=null;try{this.data=await ue().saveTree(t.revision,s),this.draft=new Map,this.picked=new Set,this.note={text:m("saved"),bad:!1}}catch(r){if(r instanceof St&&r.status===409)await this.load(),this.note={text:m("treeConflict"),bad:!0};else{const i=r instanceof St?r.body.details.meter_ids:void 0;this.note={text:i?.length&&r instanceof St&&r.code==="tree_cycle"?m("treeCycle",{names:i.map(o=>this.nameOf(o)).join(", ")}):tt(r),bad:!0}}}finally{this.saving=!1}}}feed(t,e){const s=new Map(this.draft);for(const r of t)s.set(r,e===We?null:e);this.draft=s,this.note=null}pick(t,e){const s=new Set(this.picked);e?s.add(t):s.delete(t),this.picked=s}options(t,e){const s=this.data?.items??[],r=Bo(s,this.draft),i=Lo(s,this.draft,t),o=l=>h=>({id:h.meter_id,label:h.name,group:l});return[{id:We,label:m("fromOutside")},...i.filter(l=>r.has(l.meter_id)).map(o(m("boards"))),...e?i.filter(l=>!r.has(l.meter_id)).map(o(m("otherMeters"))):[]]}row({item:t,depth:e,placed:s},r,i){const o=t.meter_id,l=r.get(o),h=ce(t,this.draft),u=[t.place?.floor_name,t.status==="paused"?m("paused"):null].filter(Boolean).join(", "),p=m("feederOf",{name:t.name});return n`<div class="r" data-tree-row=${o} ?data-changed=${this.draft.has(o)}>
      <label class="who" style="--d:${this.q?0:Math.min(e,5)}">${i&&this.many?n`<sw-toggle size="sm" labelHidden in-label label=${t.name} data-tree-pick .checked=${this.picked.has(o)} @change=${f=>this.pick(o,Xi(f))}></sw-toggle>`:d}<b title=${t.name}>${t.name}</b>${u?n`<small>${u}</small>`:d}</label>
      ${l===void 0||!i?n`<span class="gapcell"></span>`:n`<button class="btn sm sug" type="button" data-tree-offer title=${`${m("takeOffer")}: ${l?this.nameOf(l):m("fromOutside")}${t.suggestion?` (${m(`sg_${t.suggestion}`)})`:""}`} @click=${()=>this.feed([o],l??We)}>${m("offer",{name:l?this.nameOf(l):m("fromOutside")})}</button>`}
      ${i?n`<sw-dropdown block label=${p} placeholder=${m("notChosen")} .items=${this.options([o],!1)} .value=${s?h??We:""} @change=${f=>this.feed([o],f.detail.id)}></sw-dropdown>`:n`<span>${s?h?this.nameOf(h):m("fromOutside"):m("notChosen")}</span>`}
    </div>`}render(){if(!this.access.manage)return n`<sw-state-panel state="forbidden" data-elec="meter-tree" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<sw-state-panel state="loading" data-elec="meter-tree" data-state="loading"></sw-state-panel>`;if(this.phase==="off")return n`<sw-state-panel state="empty" icon="route" data-elec="meter-tree" data-state="off" heading=${m("off")} hint=${m("offSettings")}></sw-state-panel>`;const{data:t}=this;if(this.phase==="error"||!t)return n`<sw-state-panel state="error" data-elec="meter-tree" data-state="error" heading=${m("failed")} hint=${this.error} @action=${()=>void this.load()}></sw-state-panel>`;if(!t.items.length)return n`<sw-state-panel state="empty" icon="bolt" data-elec="meter-tree" data-state="empty" heading=${m("noMeters")} hint=${m("noMetersHint")} actionLabel=${m("toMeters")} @action=${()=>window.location.hash="#/infra/electricity/meters"}></sw-state-panel>`;const{draft:e,q:s}=this,r=t.editable,i=mi(t.items,e),o=t.items.filter(k=>!ss(k,e)).length,l=qo(t.items,e).filter(k=>(this.only==="all"||!k.placed)&&(!s||fo([k.item.name,k.item.place?.floor_name??null,k.item.place?.unit_label??null],s))),h=Math.max(1,Math.ceil(l.length/xs)),u=Math.min(this.page,h),p=l.slice((u-1)*xs,u*xs),f=Ia(t.items,e).length,$=[...this.picked],_=p.findIndex(k=>!k.placed);return n`<div class="card" data-elec="meter-tree" data-state="ready">
      <div class="top"><h3>${m("treeTitle")}</h3><span class="mut" data-tree-left>${o?o===1?m("leftOne"):m("leftN",{n:o}):m("allPlaced")}</span><span class="sp"></span>
        ${r&&!this.many?n`<sw-button variant="ghost" size="sm" data-tree-many @click=${()=>this.many=!0}>${m("pickMany")}</sw-button>`:d}
        ${i.size&&r?n`<sw-button variant="primary" size="sm" data-tree-take-all @click=${()=>{this.draft=Fo(t.items,e),this.note=null}}>${m("takeAll",{n:i.size})}</sw-button>`:d}</div>
      <div class="top"><input type="search" placeholder=${m("search")} aria-label=${m("search")} .value=${s} @input=${k=>{this.q=k.target.value,this.page=1}} />
        <sw-segmented size="sm" label=${m("treeTitle")} .value=${this.only} .options=${[{value:"all",label:`${m("all")} (${t.items.length})`},{value:"left",label:`${m("notPlacedShort")} (${o})`}]}
          @change=${k=>{this.only=k.detail.value,this.page=1}}></sw-segmented></div>
      <div class="rows">${p.length?p.map((k,ut)=>n`${ut===_&&this.only==="all"&&!s?n`<div class="left">${m("notPlacedYet")}</div>`:d}${this.row(k,i,r)}`):n`<sw-state-panel compact state="empty" icon="check" heading=${m(s?"nothingFound":"allPlaced")}></sw-state-panel>`}</div>
      ${this.note?.bad?n`<div class="alert err" role="alert" data-save-error style="margin-block-start:var(--sw-s-3)">${this.note.text}</div>`:d}
      <div class="foot" ?data-tree-bulk=${this.many}>${this.many?n`<b>${$.length?$.length===1?m("pickedOne"):m("pickedN",{n:$.length}):m("pickSome")}</b>${$.length?n`<span>${m("fedBy")}</span>
            <sw-dropdown label=${m("fedBy")} placeholder=${m("notChosen")} .items=${this.options($,!0)} .value=${""} @change=${k=>{this.feed($,k.detail.id),this.picked=new Set}}></sw-dropdown>`:d}`:n`${f?n`<span class="mut" data-tree-changes>${f===1?m("changesOne"):m("changesN",{n:f})}</span>`:d}${this.note&&!this.note.bad?n`<span class="ok" role="status" data-saved>${this.note.text}</span>`:d}`}
        ${h>1?n`<sw-pager .page=${u} .pages=${h} @page-change=${k=>this.page=k.detail.page}></sw-pager>`:n`<span class="sp"></span>`}
        ${this.many?n`<sw-button data-tree-many-done @click=${()=>{this.many=!1,this.picked=new Set}}>${m("pickDone")}</sw-button>`:r?n`${f?n`<sw-button variant="ghost" ?disabled=${this.saving} @click=${()=>{this.draft=new Map,this.note=null}}>${m("undo")}</sw-button>`:d}
          <sw-button variant="primary" data-tree-save ?disabled=${!f||this.saving} @click=${()=>void this.save()}>${m("save")}</sw-button>`:d}</div>
    </div>`}};dt.styles=[Tt,X`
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
    `,is];wt([c()],dt.prototype,"data",2);wt([c()],dt.prototype,"phase",2);wt([c()],dt.prototype,"error",2);wt([c()],dt.prototype,"draft",2);wt([c()],dt.prototype,"picked",2);wt([c()],dt.prototype,"many",2);wt([c()],dt.prototype,"only",2);wt([c()],dt.prototype,"q",2);wt([c()],dt.prototype,"page",2);wt([c()],dt.prototype,"saving",2);wt([c()],dt.prototype,"note",2);wt([c()],dt.prototype,"access",2);dt=wt([A("elec-settings-meter-tree")],dt);export{Ol as $,Ll as A,mo as B,je as C,Al as D,Tl as E,ns as F,Mo as G,Ds as H,ci as I,ri as J,ni as K,ql as L,So as M,ue as N,Rl as O,_l as P,co as Q,Sa as R,Ts as S,ei as T,ii as U,kl as V,xl as W,yo as X,Il as Y,Dl as Z,Jl as _,il as a,fo as a0,jl as a1,_s as a2,Hl as a3,Ie as a4,zl as a5,Kl as a6,Wl as a7,xo as a8,Rs as a9,I as aa,es as ab,td as ac,Sl as ad,Cl as ae,Pl as af,Zl as ag,Is as ah,uo as ai,Ae as aj,Gl as ak,Vl as al,li as am,$o as an,Nl as ao,Ml as ap,Eo as aq,ho as ar,Bl as as,Ql as at,V as au,Yl as av,Xl as aw,El as ax,Ul as ay,Fl as az,rl as b,ml as c,al as d,cl as e,ul as f,dl as g,fl as h,nl as i,vl as j,Fn as k,pl as l,ol as m,ll as n,Ns as o,Zn as p,yl as q,$l as r,sl as s,gl as t,Ln as u,wl as v,bl as w,hl as x,ti as y,m as z};
