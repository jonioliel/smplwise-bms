import{A as l,b as n}from"./index-D41VHIkH.js";import"./sw-edit-conflict-Di5DSi5x.js";import{t as h}from"./area-text-CiWP1RS6.js";const i=s=>!!s&&(s.theirs.length>0||s.both.length>0);function w(s,t){const{labels:e,say:a}=t;return n`<sw-edit-conflict class="all" ?disabled=${t.busy} .theirs=${s.theirs.map(o=>({label:e[o],now:a(o,s.base)}))}
      .both=${s.both.map(o=>({key:o,label:e[o],mine:a(o,s.mine),now:a(o,s.base)}))}
      @choose=${o=>{s.choose(o.detail.key,o.detail.whose),t.changed()}}></sw-edit-conflict>
    ${t.alone&&!s.both.length?n`<div><sw-button data-go-on @click=${()=>{s.theirs=[],t.changed()}}>${h("המשך")}</sw-button></div>`:l}`}export{i as h,w as n};
