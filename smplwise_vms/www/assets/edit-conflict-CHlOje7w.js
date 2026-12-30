import{A as l,b as n}from"./index-DMovrgfE.js";import"./sw-edit-conflict-tjU0Uts0.js";import{t as h}from"./area-text-cXj7bUu7.js";const i=s=>!!s&&(s.theirs.length>0||s.both.length>0);function w(s,t){const{labels:e,say:a}=t;return n`<sw-edit-conflict class="all" ?disabled=${t.busy} .theirs=${s.theirs.map(o=>({label:e[o],now:a(o,s.base)}))}
      .both=${s.both.map(o=>({key:o,label:e[o],mine:a(o,s.mine),now:a(o,s.base)}))}
      @choose=${o=>{s.choose(o.detail.key,o.detail.whose),t.changed()}}></sw-edit-conflict>
    ${t.alone&&!s.both.length?n`<div><sw-button data-go-on @click=${()=>{s.theirs=[],t.changed()}}>${h("המשך")}</sw-button></div>`:l}`}export{i as h,w as n};
