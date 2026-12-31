import{b as t,A as r,n as f,E as m,o as c,q as v}from"./index-BnthiMMC.js";import{e as $}from"./styles-CHPoqyJW.js";import{r as b}from"./residents-styles-DXv9kJN9.js";import{t as e}from"./customer-card-DVJ5wyve.js";import{C as g}from"./base-DkgbH5fN.js";import{c as y}from"./styles-Djvg43wA.js";import{m as x,c as u}from"./doors-CVAKuyjY.js";import"./sw-logo-art-PLtEZJxU.js";import"./sw-pager-CmyogOii.js";import"./fit-rows-B4eckIyC.js";import"./elec-format-BjoCHTGE.js";import"./day-key-CjpNVc6K.js";import"./pad-CImDeuHV.js";import"./unit-name-CMLyq9eP.js";var k=Object.defineProperty,z=Object.getOwnPropertyDescriptor,p=(s,a,h,i)=>{for(var o=i>1?void 0:i?z(a,h):a,w=s.length-1,d;w>=0;w--)(d=s[w])&&(o=(i?d(a,h,o):d(o))||o);return i&&o&&k(a,h,o),o};let l=class extends g{constructor(){super(...arguments),this.rows=[],this.match="",this.create="",this.show="all",this.query=""}willUpdate(s){!s.has("kept")||!this.kept||(this.show=this.kept.show,this.query=this.kept.query,this.tallest=this.kept.tallest??=this.tallest,super.goTo("customers",this.kept.first))}goTo(s,a){super.goTo(s,a),this.kept&&Object.assign(this.kept,{show:this.show,query:this.query,first:a})}shown(){const s=this.query.trim().toLowerCase();return this.rows.filter(a=>(this.show==="free"?!a.where:this.show==="debt"?(a.owes??0)>0:!0)&&(!s||`${a.name} ${a.number} ${a.where}`.toLowerCase().includes(s)))}row(s){const a=this.layout==="phone",h=t`<span class="chip c-warn nodot">${e("לא משויך ליחידה")}</span>`;return t`<div class="card cust" role="listitem" data-customer-row=${s.key}>
      <div class="row">${s.company?t`<span class="face first" aria-hidden="true"><sw-icon name="building" size="18"></sw-icon></span>`:t`<sw-avatar class="first" decorative name=${s.name} size="36"></sw-avatar>`}
        <div class="who"><a class="rowlink h3" dir="auto" title=${s.name} href=${s.href}>${s.name}</a>
          <div class="mut">${a?s.where||e("לא משויך ליחידה"):s.number?t`${e("מספר לקוח")} <bdi>${s.number}</bdi>`:e("בלי מספר")}</div></div>
        ${s.owes?t`<bdi class="owes ${s.late?"late":""}" title=${s.late?e("לתשלום, חלק באיחור"):e("לתשלום")}>${x(s.owes)}</bdi>`:r}${s.sides&&u(s.sides).length?t`<div class="sides" data-difference>${u(s.sides).map(i=>t`<span>${i}</span>`)}</div>`:r}</div>
      ${a?t`<div class="more"><span>${s.number?e("לקוח {n}",{n:s.number}):e("בלי מספר")}</span><span>${e("קבוצות מונים")} <bdi>${s.accounts??0}</bdi></span>${s.phone?t`<span><bdi>${s.phone}</bdi></span>`:r}${s.email?t`<span><bdi>${s.email}</bdi></span>`:r}</div>`:t`<dl class="kv"><dt>${e("יחידה")}</dt><dd title=${s.where}>${s.where||h}</dd>
        <dt>${e("קבוצות מונים")}</dt><dd>${s.accounts??0}</dd>
        ${s.phone||s.email?t`<dt>${s.phone?e("טלפון"):e("דוא״ל")}</dt><dd class="ways">${s.phone?t`<bdi class="tel">${s.phone}</bdi>`:r}${s.email?t`<span class="mail"><bdi>${s.email}</bdi></span>`:r}</dd>`:r}</dl>`}</div>`}render(){const s=this.rows.filter(n=>!n.where).length,a=this.rows.some(n=>n.owes!==null),h=this.shown(),i=this.layout==="phone",o=[{value:"all",label:e("הכול")},...a?[{value:"debt",label:e("עם חוב")}]:[],{value:"free",label:s?e("בלי יחידה ({n})",{n:s}):e("בלי יחידה")}],w=t`<sw-segmented class="turn" size="sm" label=${e("סינון")} .options=${o} .value=${this.show}
      @change=${n=>{this.show=n.detail.value,this.goTo("customers",0)}}></sw-segmented>`,d=this.match?t`<a class="btn ${i?"sm":""}" data-open-match aria-label=${e("התאמה לדיירים")} href=${this.match}><sw-icon name="link" size="16"></sw-icon><span class="say">${i?e("התאמה"):e("התאמה לדיירים")}</span></a>`:r;return t`<div class="row"><input type="search" data-search aria-label=${e("חיפוש לקוח")} placeholder=${e("חיפוש לקוח")} .value=${this.query} @input=${n=>{this.query=n.target.value,this.goTo("customers",0)}} />
        ${i?r:t`${w}<span class="sp"></span>${d}`}
        ${this.create?t`<a class="btn pri ${i?"sm":""}" data-new-customer href=${this.create}>${e("+ לקוח חדש")}</a>`:r}</div>
      ${i?t`<div class="row">${w}<span class="sp"></span>${d}</div>`:r}
      ${h.length?this.list("customers",h,n=>this.row(n)):this.nothingHere("users",this.rows.length?e("אין לקוחות שמתאימים לחיפוש."):e("אין עדיין לקוחות. לקוח שנוצר כאן יופיע גם במסך הדיירים והעסקים."))}`}};l.styles=[b,$,y,f`
    /* wider than its cards by their shadow, which the edge would cut */
    :host { display: flex; flex-direction: column; gap: var(--sw-s-3); min-block-size: 0; inline-size: auto; margin-inline: calc(-1 * var(--sw-s-3)); padding-inline: var(--sw-s-3); }
    .row { flex: none; }
    .fit { overflow: clip; overflow-clip-margin: var(--sw-s-3); }
    :host([data-layout='wide']) .fit, :host([data-layout='mid']) .fit { display: grid; grid-template-columns: repeat(auto-fill, minmax(max(14rem, (100% - 2 * var(--sw-s-3)) / 3.1), 1fr)); gap: var(--sw-s-3); align-content: start; }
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
    .cust .sides { flex: 1 0 100%; display: flex; flex-wrap: wrap; justify-content: flex-end; column-gap: var(--sw-s-3); font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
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
  `];p([m({attribute:!1})],l.prototype,"rows",2);p([m()],l.prototype,"match",2);p([m()],l.prototype,"create",2);p([m({attribute:!1})],l.prototype,"kept",2);p([c()],l.prototype,"show",2);p([c()],l.prototype,"query",2);l=p([v("customer-list-view")],l);export{l as CustomerListView};
