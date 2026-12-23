import{b as t,A as o,n as c,E as m,o as u,q as f}from"./index-BK3WaSAh.js";import{e as v}from"./styles-CiRicD1x.js";import{r as $}from"./residents-styles-NjixlFka.js";import{t as s}from"./customer-card-BLVcJoed.js";import{C as b}from"./base-CPlQzstg.js";import{c as g}from"./styles-Dk6mNB7g.js";import{m as y}from"./words-BHtRbd8c.js";import"./sw-logo-art-PLtEZJxU.js";import"./sw-pager-CpiXaS_C.js";import"./elec-format-DiVZDuhX.js";import"./day-key-Btb2mbNZ.js";import"./pad-CImDeuHV.js";import"./unit-name-UbH9ZpKS.js";import"./doors-DWmwTbuY.js";var k=Object.defineProperty,x=Object.getOwnPropertyDescriptor,p=(e,a,h,i)=>{for(var r=i>1?void 0:i?x(a,h):a,w=e.length-1,d;w>=0;w--)(d=e[w])&&(r=(i?d(a,h,r):d(r))||r);return i&&r&&k(a,h,r),r};let l=class extends b{constructor(){super(...arguments),this.rows=[],this.match="",this.create="",this.show="all",this.query=""}willUpdate(e){!e.has("kept")||!this.kept||(this.show=this.kept.show,this.query=this.kept.query,this.tallest=this.kept.tallest??=this.tallest,super.goTo("customers",this.kept.page))}goTo(e,a){super.goTo(e,a),this.kept&&Object.assign(this.kept,{show:this.show,query:this.query,page:a})}shown(){const e=this.query.trim().toLowerCase();return this.rows.filter(a=>(this.show==="free"?!a.where:this.show==="debt"?(a.owes??0)>0:!0)&&(!e||`${a.name} ${a.number} ${a.where}`.toLowerCase().includes(e)))}row(e){const a=this.layout==="phone",h=t`<span class="chip c-warn nodot">${s("לא משויך ליחידה")}</span>`;return t`<div class="card cust" role="listitem" data-customer-row=${e.key}>
      <div class="row">${e.company?t`<span class="face first" aria-hidden="true"><sw-icon name="building" size="18"></sw-icon></span>`:t`<sw-avatar class="first" decorative name=${e.name} size="36"></sw-avatar>`}
        <div class="who"><a class="rowlink h3" dir="auto" title=${e.name} href=${e.href}>${e.name}</a>
          <div class="mut">${a?e.where||s("לא משויך ליחידה"):e.number?t`${s("מספר לקוח")} <bdi>${e.number}</bdi>`:s("בלי מספר")}</div></div>
        ${e.owes?t`<bdi class="owes ${e.late?"late":""}" title=${e.late?s("לתשלום, חלק באיחור"):s("לתשלום")}>${y(e.owes)}</bdi>`:o}</div>
      ${a?t`<div class="more"><span>${e.number?s("לקוח {n}",{n:e.number}):s("בלי מספר")}</span><span>${s("חשבונות")} <bdi>${e.accounts??0}</bdi></span>${e.phone?t`<span><bdi>${e.phone}</bdi></span>`:o}${e.email?t`<span><bdi>${e.email}</bdi></span>`:o}</div>`:t`<dl class="kv"><dt>${s("יחידה")}</dt><dd title=${e.where}>${e.where||h}</dd>
        <dt>${s("חשבונות")}</dt><dd>${e.accounts??0}</dd>
        ${e.phone||e.email?t`<dt>${e.phone?s("טלפון"):s("דוא״ל")}</dt><dd class="ways">${e.phone?t`<bdi class="tel">${e.phone}</bdi>`:o}${e.email?t`<span class="mail"><bdi>${e.email}</bdi></span>`:o}</dd>`:o}</dl>`}</div>`}render(){const e=this.rows.filter(n=>!n.where).length,a=this.rows.some(n=>n.owes!==null),h=this.shown(),i=this.layout==="phone",r=[{value:"all",label:s("הכול")},...a?[{value:"debt",label:s("עם חוב")}]:[],{value:"free",label:e?s("בלי יחידה ({n})",{n:e}):s("בלי יחידה")}],w=t`<sw-segmented class="turn" size="sm" label=${s("סינון")} .options=${r} .value=${this.show}
      @change=${n=>{this.show=n.detail.value,this.goTo("customers",1)}}></sw-segmented>`,d=this.match?t`<a class="btn ${i?"sm":""}" data-open-match aria-label=${s("התאמה לדיירים")} href=${this.match}><sw-icon name="link" size="16"></sw-icon><span class="say">${i?s("התאמה"):s("התאמה לדיירים")}</span></a>`:o;return t`<div class="row"><input type="search" data-search aria-label=${s("חיפוש לקוח")} placeholder=${s("חיפוש לקוח")} .value=${this.query} @input=${n=>{this.query=n.target.value,this.goTo("customers",1)}} />
        ${i?o:t`${w}<span class="sp"></span>${d}`}
        ${this.create?t`<a class="btn pri ${i?"sm":""}" data-new-customer href=${this.create}>${s("+ לקוח חדש")}</a>`:o}</div>
      ${i?t`<div class="row">${w}<span class="sp"></span>${d}</div>`:o}
      ${h.length?this.list("customers",h,n=>this.row(n)):this.nothingHere("users",this.rows.length?s("אין לקוחות שמתאימים לחיפוש."):s("אין עדיין לקוחות. לקוח שנוצר כאן יופיע גם במסך הדיירים והעסקים."))}`}};l.styles=[$,v,g,c`
    /* wider than its cards by their shadow, which the edge would cut */
    :host { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: 0; inline-size: auto; margin-inline: calc(-1 * var(--sw-s-3)); padding-inline: var(--sw-s-3); }
    .row { flex: none; }
    .fit { overflow: clip; overflow-clip-margin: var(--sw-s-3); }
    :host([data-layout='wide']) .fit, :host([data-layout='mid']) .fit { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: var(--sw-s-3); align-content: start; }
    :host([data-layout='mid']) .fit { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .cust { padding-block: var(--sw-s-3); }
    /* an amount that leaves no room for the name goes under it */
    .cust .row { flex-wrap: wrap; }
    .cust .first { inline-size: 2.25rem; block-size: 2.25rem; justify-content: center; padding: 0; flex: none; }
    .cust .who { flex: 1 1 6em; min-inline-size: 0; }
    /* a name that does not fit loses its end, also a Hebrew one in an English page; the number under it is never cut */
    .cust .rowlink { display: block; min-block-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; text-align: -webkit-match-parent; text-align: match-parent; }
    .cust .mut { overflow-wrap: anywhere; }
    .cust .kv { margin-block-start: var(--sw-s-2); gap: var(--sw-s-1) var(--sw-s-3h); }
    .cust .kv dd { min-inline-size: 0; overflow-wrap: anywhere; }
    .cust .kv .ways { display: flex; flex-wrap: wrap; gap: 0 var(--sw-s-3); }
    .cust .kv .tel { white-space: nowrap; }
    .cust .kv .mail { min-inline-size: 0; }
    .cust .kv .mail:not(:first-child) { font-weight: var(--sw-fw-regular); color: var(--sw-text-2); }
    .cust .kv .chip { padding-block: 0; min-block-size: 0; line-height: inherit; }
    .cust .owes { flex: none; align-self: flex-start; margin-inline-start: auto; font-weight: var(--sw-fw-bold); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .cust .owes.late { color: var(--sw-danger-text); }
    :host([data-layout='phone']) .cust { padding: var(--sw-s-2) var(--sw-s-3); }
    :host([data-layout='phone']) .cust .owes { align-self: center; }
    :host([data-layout='phone']) input { flex: 1; min-inline-size: 0; }
    /* a phone has no room for a hint over a cut name: everything of a row is whole, in as many lines as it takes */
    :host([data-layout='phone']) .cust .rowlink { white-space: normal; overflow: visible; overflow-wrap: anywhere; line-height: 1.3; }
    /* the narrowest phones: the filter and the matching stay on one line, its icon alone */
    @media (max-width: 24em) { :host([data-layout='phone']) .say { display: none; } }
    .more { display: flex; flex-wrap: wrap; gap: 0 var(--sw-s-3); margin-block-start: var(--sw-s-1); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .more > * { min-inline-size: 0; overflow-wrap: anywhere; }
  `];p([m({attribute:!1})],l.prototype,"rows",2);p([m()],l.prototype,"match",2);p([m()],l.prototype,"create",2);p([m({attribute:!1})],l.prototype,"kept",2);p([u()],l.prototype,"show",2);p([u()],l.prototype,"query",2);l=p([f("customer-list-view")],l);export{l as CustomerListView};
