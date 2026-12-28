import{L as n,q as h}from"./print-ink-DHRRnzjf.js";import{e as c}from"./events-print-BCg1I-2N.js";import{S as d}from"./stickers-gH7Z5mzK.js";const b={elevator:"elevator",gate:"doorOpen",light:"light",power:"bolt",water:"drop",waste:"trash",climate:"fan",other:"wrench"},g=e=>b[e]??"wrench";function x(e){return!!e&&!e.missing.includes("tickets_off")&&!e.missing.includes("stickers_off")}function S(e){return e.includes("intake_off")?"intake":e.length?"page":null}function I(e,i,t,o){return[...e.map(a=>({id:a.id,scan:"all",name:a.name,place:a.place,icon:g(a.kind),url:a.url,on:a.on,last:a.last_scan_at,reports:a.reports_month,sticker:a,tag:null})),...i.filter(a=>!a.revoked_at).map(a=>{const l=o(a),s=a.label||l;return{id:`tag:${a.id}`,scan:"team",name:s,place:l===s?"":l,icon:"qr",url:t(a),on:!0,last:a.last_scan_at,reports:0,sticker:null,tag:a}})]}const $=e=>e.on&&!!e.url,f=[{id:"s",w:60,h:40,cols:3,rows:6},{id:"m",w:90,h:60,cols:2,rows:4},{id:"l",w:180,h:125,cols:1,rows:2}],m=5,w=e=>(297-e.rows*e.h-(e.rows-1)*m)/2,u=(e,i)=>Math.ceil(e/(i.cols*i.rows)),A=`
@page { size: A4 portrait; margin: 0; }
html, body { margin: 0; padding: 0; background: ${n.paper}; color: ${n.ink}; font-family: "Heebo", "Segoe UI", Arial, sans-serif; line-height: 1.25; }
.a4 { box-sizing: border-box; inline-size: 210mm; block-size: 297mm; overflow: hidden; display: grid; justify-content: center; align-content: start; gap: ${m}mm; break-after: page; }
.a4:last-child { break-after: auto; }
.label { box-sizing: border-box; overflow: hidden; display: grid; grid-template-columns: auto minmax(0, 1fr); align-items: center; border: 0.2mm dashed ${n.cut}; break-inside: avoid; }
.label svg { display: block; }
.n { font-weight: 700; overflow-wrap: anywhere; }
.n, .p { overflow: hidden; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; }
.p { color: ${n.muted}; overflow-wrap: anywhere; -webkit-line-clamp: 2; }
.a { font-weight: 700; white-space: nowrap; }
.a bdi { display: block; }
.n, .p, .a bdi { text-align: right; }
${f.map(e=>`.${e.id} .a4 { grid-template-columns: repeat(${e.cols}, ${e.w}mm); grid-auto-rows: ${e.h}mm; padding-block-start: ${w(e)}mm; }
.${e.id} .label { inline-size: ${e.w}mm; block-size: ${e.h}mm; padding: ${e.h*.05}mm; gap: ${e.h*.05}mm; border-radius: ${e.h*.05}mm; font-size: ${e.h*.075}mm; }
.${e.id} .label svg { inline-size: ${e.h*.72}mm; block-size: ${e.h*.72}mm; }
.${e.id} .n { font-size: ${e.h*.095}mm; }
.${e.id} .a { margin-block-start: ${e.h*.04}mm; font-size: ${e.h*.085}mm; }`).join(`
`)}
`;function k(e,i){const t=h(e.url??""),o=e.scan==="all"?`<div class="a"><bdi lang="he" dir="rtl">${d.he}</bdi>${i==="both"?`<bdi lang="en" dir="ltr">${d.en}</bdi>`:""}</div>`:"";return`<div class="label"><svg viewBox="0 0 ${t.size} ${t.size}" shape-rendering="crispEdges"><rect width="${t.size}" height="${t.size}" fill="${n.paper}"/><path d="${t.d}" fill="${n.code}"/></svg><div><div class="n" dir="auto">${c(e.name)}</div>${e.place?`<div class="p" dir="auto">${c(e.place)}</div>`:""}${o}</div></div>`}function O(e,i,t){const o=e.filter($),a=i.cols*i.rows,l=Array.from({length:u(o.length,i)},(s,r)=>`<section class="a4">${o.slice(r*a,(r+1)*a).map(p=>k(p,t)).join("")}</section>`);return`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><title> </title></head><body class="${i.id}">${l.join("")}</body></html>`}export{m as G,A as S,f as a,u as b,S as c,x as d,g as k,$ as p,I as r,O as s,w as t};
