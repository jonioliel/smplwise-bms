import{dJ as b,bx as Ve,af as X,bh as C,cf as it,F as P,bG as ls,bF as St,v3 as pe,cd as me,j as Bt,bt as ds,bv as cs,u as Ut,z as M,k as c,a as rt,aY as pt,yj as et,yk as nt,q as N,a8 as g,A as d,b as n,ek as qe,yl as oe,m as st,ym as V,ai as mt,c as gt,yn as us,eK as hs,iH as ps,yo as We,en as ms,yp as fe,ep as ve,eq as fs,er as vs,et as $s,yq as gs,yr as ws,ys as bs,yt as ys}from"./index-C9oPhFQB.js";import{f as q,t as je,a as _s,m as ks,M as xs,b as Ss,c as $e,d as Cs,e as zs,g as ge,h as Ps,i as As,j as Ds,k as Ns,l as Es}from"./meters-page-base-DYQvKU4n.js";import{e as Ke}from"./styles-BfLtbHOZ.js";import{b as ot}from"./bubble-chrome-DYOb4qzK.js";import"./sw-table-BLmd7GPh.js";import{T as le}from"./toast-controller-BPX0Tkjm.js";import"./sw-place-tree-vJlx6LUM.js";import{c as Ms}from"./confirm-dialog-vFAiQnC8.js";import{s as Os,u as Rs}from"./static-avhYqMNo.js";import{i as Ts,a as Ls}from"./infra-pages-BDKP1Un0.js";import"./sw-logo-art-PLtEZJxU.js";import"./day-key-CpLUamnv.js";import"./pad-CImDeuHV.js";import"./if-defined-BJgsw6ox.js";const we=new Map;function Fs(t){let e=we.get(t);return e||(e=new Intl.DateTimeFormat("en-US",{timeZone:t,hourCycle:"h23",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit"}),we.set(t,e)),e}function H(t,e){const a={};for(const i of Fs(e).formatToParts(t))i.type!=="literal"&&(a[i.type]=Number(i.value));return{y:a.year,mo:a.month,d:a.day,h:a.hour===24?0:a.hour,mi:a.minute}}const Is=(t,e)=>{const a=H(t,e);return a.h*60+a.mi};function be(t,e){const a=H(new Date(t),e);return Date.UTC(a.y,a.mo-1,a.d,a.h,a.mi)-(t-(t%6e4+6e4)%6e4)}function Yt(t,e){const a=Date.UTC(t.y,t.mo-1,t.d,t.h,t.mi),i=be(a,e);let r=a-i;const o=be(r,e);return o!==i&&(r=a-o),new Date(r)}const tt=t=>String(t).padStart(2,"0"),He=(t,e)=>{const a=H(t,e);return`${a.y}-${tt(a.mo)}-${tt(a.d)}`};function Bs(t,e){const a=H(t,e);return`${a.y}-${tt(a.mo)}-${tt(a.d)}T${tt(a.h)}:${tt(a.mi)}`}function Us(t,e){const a=/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(t.trim());if(!a)return null;const[i,r,o,l,u]=a.slice(1).map(Number);return r<1||r>12||o<1||o>31||l>23||u>59?null:Yt({y:i,mo:r,d:o,h:l,mi:u},e)}const Vt=t=>{if(!t)return null;const e=new Date(t);return Number.isNaN(e.getTime())?null:e};function Jt(t,e){const a=Vt(t);if(!a)return"-";const i=H(a,e);return`${tt(i.h)}:${tt(i.mi)}`}function $t(t,e){const a=Vt(t);if(!a)return"-";const i=H(a,e);return`${tt(i.d)}.${tt(i.mo)}.${i.y} ${tt(i.h)}:${tt(i.mi)}`}function Ge(t,e,a){const i=H(t,a),r=H(e,a);return Math.round((Date.UTC(r.y,r.mo-1,r.d)-Date.UTC(i.y,i.mo-1,i.d))/864e5)}function Vs(t,e,a){const i=Vt(t);return i?Ge(e,i,a)===0?Jt(t,a):$t(t,a):"-"}function Ye(t,e,a){const i=Vt(t);if(!i)return"-";const r=Ge(e,i,a);return r===0?Jt(t,a):r===1?b("מחר {t}",{t:Jt(t,a)}):$t(t,a)}const z="infra/water/",ft=t=>{const e=new URLSearchParams;for(const[i,r]of Object.entries(t))r!==void 0&&r!==""&&e.set(i,String(r));const a=e.toString();return a?`?${a}`:""},Je={night_from:"01:00",night_to:"05:00",night_min_lph:6,night_min_intervals:8},Ct={durations:[15,60,240,1440],default:60,max:10080},w={listMeters:async()=>X()?(await C(`${z}meters`)).items:[],meter:t=>C(`${z}meters/${encodeURIComponent(t)}`),candidates:async(t="")=>X()?(await C(`${z}candidates${ft({q:t,include_rejected:!0})}`)).items:[],createMeter:t=>P(`${z}meters`,t),patchMeter:(t,e)=>St(`${z}meters/${encodeURIComponent(t.id)}`,{revision:t.revision,...e}),retireMeter:t=>it(`${z}meters/${encodeURIComponent(t.id)}${ft({revision:t.revision})}`),replaceMeter:(t,e)=>P(`${z}meters/${encodeURIComponent(t.id)}/replace`,{revision:t.revision,...e}),previewReplace:(t,e)=>P(`${z}meters/${encodeURIComponent(t.id)}/replace/preview`,{revision:t.revision,...e}),series:async(t,e,a,i)=>X()?(await C(`${z}meters/${encodeURIComponent(t)}/series${ft({from:a,to:i,bucket:e})}`)).items:[],consumption:async(t,e,a)=>X()?C(`${z}consumption${ft({from:t,to:e,bucket:a})}`):{from:t,to:e,items:[],total_litres:null,previous_total_litres:null,series:[]},consumptionCsvUrl:(t,e,a)=>ls(`${z}consumption.csv${ft({from:t,to:e,lang:a})}`),manualReadings:async t=>X()?(await C(`${z}meters/${encodeURIComponent(t)}/manual-readings`)).items:[],addManual:(t,e)=>P(`${z}meters/${encodeURIComponent(t)}/manual-readings`,e),undoManual:(t,e)=>P(`${z}meters/${encodeURIComponent(t)}/manual-readings/${encodeURIComponent(e)}/undo`,{}),events:async(t,e)=>{if(!X())return{items:[],summary:{open:0,acked:0,last_7d:0,open_leaks:0,snoozed:0}};const a=await C(`${z}events${ft({state:t,meter_id:e})}`);return e||Ws(a.summary.open),a},ack:t=>P(`${z}events/${encodeURIComponent(t)}/ack`,{}),snooze:(t,e)=>P(`${z}events/${encodeURIComponent(t)}/snooze`,e===void 0?{}:{minutes:e}),unsnooze:t=>it(`${z}events/${encodeURIComponent(t)}/snooze`),alerts:async()=>X()?C(`${z}alerts`):{rules:Je,snooze:Ct,snooze_limits:{min:5,max:43200,count:12},row_version:0,can_edit:!0},saveSnooze:(t,e)=>Ve(`${z}alerts`,{snooze:t,row_version:e})};let Zt=0;const Qt=new Set,qs=()=>Zt;function Ws(t){if(t!==Zt){Zt=t;for(const e of Qt)e(t)}}function js(t){return Qt.add(t),()=>Qt.delete(t)}let Nt=null;async function Pt(t=!1){if(!t&&Nt&&Date.now()-Nt.at<6e4)return Nt.cfg;let e=null;try{e=await w.alerts()}catch{e=null}return Nt={at:Date.now(),cfg:e},e}const ye=t=>{const[e,a]=t.split(":").map(Number);return(e||0)*60+(a||0)};function de(t,e){return t?{night_from:t.rules.night_from,night_to:t.rules.night_to}:e}const Ks=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone||"UTC"}catch{return"UTC"}};function Hs(t,e=new Date,a=Ks()){const i=ye(t.night_from),r=ye(t.night_to),o=H(e,a),l={y:o.y,mo:o.mo,d:o.h*60+o.mi<i?o.d-1:o.d},u=Yt({...l,h:Math.floor(i/60),mi:i%60},a),h=Yt({...l,d:l.d+(r<=i?1:0),h:Math.floor(r/60),mi:r%60},a);return{from:u,to:h>e?e:h}}function Gs(t){return Math.max(1/24,(t.to.getTime()-t.from.getTime())/864e5)}function Ys(t){const e=t.map(a=>a.litres).filter(a=>a!=null);return e.length?Math.round(Math.min(...e)*10)/10:null}function Xt(t){const e=t.rules?.night_rule;return typeof e=="boolean"?!e:t.kind==="irrigation"}const _e=new Map;async function Ze(t,e,a){const i={};if(!e){for(const o of t)i[o.id]=Xt(o)?"off":null;return i}const r=Hs(e,new Date,a);return await Promise.all(t.map(async o=>{if(Xt(o))return void(i[o.id]="off");if(o.status==="retired"||o.value_l===null)return void(i[o.id]=null);const l=`${o.id}|${r.from.getTime()}`,u=_e.get(l);if(u&&Date.now()-u.at<6e5)return void(i[o.id]=u.v);try{const h=Ys(await w.series(o.id,"1h",r.from.toISOString(),r.to.toISOString()));_e.set(l,{at:Date.now(),v:h}),i[o.id]=h}catch{i[o.id]=null}})),i}const Qe=t=>t.area_id??"_none";function Js(t,e=pe("ללא קומה"),a=pe("ללא אזור")){const i=new Map;for(const r of t){const o=r.floor_id??"",l=i.get(o)??{floor_id:o,name:r.floor_name??e,count:0,areas:[]};l.count++;const u=Qe(r),h=l.areas.find(y=>y.area_id===u);h?h.count++:l.areas.push({area_id:u,name:r.area_name??a,count:1}),i.set(o,l)}return[...i.values()]}const $="infra/water/",dt=t=>{const e=new URLSearchParams;for(const[i,r]of Object.entries(t))r!==void 0&&r!==""&&e.set(i,String(r));const a=e.toString();return a?`?${a}`:""},Kt=()=>`wb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,10)}`,v={sharedSettings:()=>C(`${$}billing/shared`),listCustomers:t=>X()?C(`${$}customers${dt({q:t})}`):Promise.resolve({items:[],total:0}),customer:t=>C(`${$}customers/${t}`),nextCustomerNumber:()=>C(`${$}customers/next-number`),createCustomer:t=>P(`${$}customers`,t),updateCustomer:(t,e)=>St(`${$}customers/${t}`,e),deleteCustomer:(t,e)=>it(`${$}customers/${t}${dt({base_revision:e})}`),listTariffs:()=>X()?C(`${$}tariffs`):Promise.resolve({items:[]}),createTariff:t=>P(`${$}tariffs`,t),renameTariff:(t,e)=>St(`${$}tariffs/${t}`,{name:e}),deleteTariff:t=>it(`${$}tariffs/${t}`),addVersion:(t,e)=>P(`${$}tariffs/${t}/versions`,e),correctVersion:(t,e,a)=>St(`${$}tariffs/${t}/versions/${e}`,a),deleteVersion:(t,e)=>it(`${$}tariffs/${t}/versions/${e}`),listAccounts:t=>X()?C(`${$}accounts${dt({q:t})}`):Promise.resolve({items:[],summary:{active:0,drafts:0}}),account:t=>C(`${$}accounts/${t}`),accountStatus:t=>C(`${$}accounts/${t}/status`),accountHistory:(t,e=12)=>C(`${$}accounts/${t}/history${dt({past:e})}`),accountBills:t=>C(`${$}accounts/${t}/bills`),createAccount:t=>P(`${$}accounts`,t),updateAccount:(t,e)=>St(`${$}accounts/${t}`,e),deleteAccount:(t,e)=>it(`${$}accounts/${t}${dt({base_revision:e})}`),preset:(t,e,a,i)=>P(`${$}formula/preset`,{preset:t,meter_ids:e,main_meter_id:a,percent:i}),listBills:(t={})=>X()?C(`${$}bills${dt(t)}`):Promise.resolve({items:[],total:0,counts:{draft:0,issued:0,sent:0,paid:0,void:0},sums:{open:"0.00",paid:"0.00"}}),bill:t=>C(`${$}bills/${t}`),billEvents:t=>C(`${$}bills/${t}/events`),createBill:(t,e)=>P(`${$}accounts/${t}/bills`,{period:e,client_request_id:Kt()}),recalculate:t=>P(`${$}bills/${t.id}/recalculate`,{row_version:t.row_version}),deleteDraft:t=>it(`${$}bills/${t.id}${dt({row_version:t.row_version})}`),issue:(t,e=Kt())=>P(`${$}bills/${t.id}/issue`,{row_version:t.row_version,client_request_id:e}),markSent:(t,e,a="")=>P(`${$}bills/${t.id}/sent`,{how:e,note:a,row_version:t.row_version}),markPaid:(t,e="")=>P(`${$}bills/${t.id}/paid`,{reference:e,row_version:t.row_version}),void:(t,e)=>P(`${$}bills/${t.id}/void`,{reason:e,row_version:t.row_version}),correct:t=>P(`${$}bills/${t.id}/correct`,{client_request_id:Kt()}),snooze:(t,e)=>P(me`infra/water/events/${t}/snooze`,e===void 0?{}:{minutes:e}),unsnooze:t=>it(me`infra/water/events/${t}/snooze`),saveSnooze:(t,e)=>Ve("infra/water/alerts",{snooze:t,row_version:e})},Zs=Bt`
  :host {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-inline-size: 0;
  }
  .page {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-inline-size: 0;
  }
  .head .inp {
    flex: 0 1 280px;
  }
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
  h3.sec {
    margin: 0;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
  }
  svg.chart {
    inline-size: 100%;
    block-size: auto;
    max-block-size: 170px;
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
  svg.chart .bar.night {
    fill: color-mix(in srgb, var(--sw-heading, var(--sw-text)) 55%, var(--sw-surface-3));
  }
  svg.chart .bar.leak {
    fill: var(--sw-danger);
  }
  svg.chart .win {
    fill: color-mix(in srgb, var(--sw-heading, var(--sw-text)) 7%, transparent);
  }
  svg.chart text {
    fill: var(--sw-text-3);
    font-size: var(--sw-fs-xs);
  }
  svg.chart text.val {
    fill: var(--sw-text-2);
  }
  /* WKWATER-POLISH-2331: the chart is drawn at the card's own width (page-usage.ts measures it), so it fills the card instead of a
     560 px island beside an empty half */
  .usage-chart {
    min-inline-size: 0;
  }
  .legend {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    font-size: var(--sw-fs-xs);
    color: var(--sw-text-3);
  }
  .legend i {
    display: inline-block;
    inline-size: 10px;
    block-size: 10px;
    border-radius: 2px;
    margin-inline-end: 4px;
    vertical-align: -1px;
  }
  .share {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  .share i {
    display: inline-block;
    inline-size: 56px;
    block-size: 6px;
    border-radius: 3px;
    background: var(--sw-surface-3);
    overflow: hidden;
  }
  .share i b {
    display: block;
    block-size: 100%;
    background: var(--sw-accent);
  }
  .up {
    color: var(--sw-danger-text);
  }
  .down {
    color: var(--sw-success-text);
  }
  .bad {
    color: var(--sw-danger-text);
    font-weight: var(--sw-fw-semibold);
  }
  .acts {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
    justify-content: flex-end;
    align-items: center;
  }
  .li .acts {
    flex: none;
  }
  table.t td {
    padding-block: 9px;
  }
  /* CR-CMP2-TABLES-CONSUMPTION-2450: the water tables (sw-table) keep their 9 px rows */
  sw-table.t {
    --sw-table-cell-pad: 9px 12px;
  }
  /* a period's change in a table: a rise in the danger ink, a fall in the success ink (as .up / .down) */
  sw-table.t::part(up) {
    color: var(--sw-danger-text);
  }
  sw-table.t::part(down) {
    color: var(--sw-success-text);
  }
  /* the usage table's share bar (as .share) */
  sw-table.t::part(share) {
    display: inline-flex;
    align-items: center;
    gap: 6px;
  }
  sw-table.t::part(share-track) {
    display: inline-block;
    inline-size: 56px;
    block-size: 6px;
    border-radius: 3px;
    background: var(--sw-surface-3);
    overflow: hidden;
  }
  sw-table.t::part(share-fill) {
    display: block;
    block-size: 100%;
    background: var(--sw-accent);
  }
  .backrow {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
  .cols.side {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: 14px;
    align-items: start;
  }
  .col {
    display: flex;
    flex-direction: column;
    gap: 14px;
    min-inline-size: 0;
  }
  .cols.side .card {
    padding: 12px 14px;
  }
  .cols.side .kv {
    gap: 3px 14px;
  }
  .formgrid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }
  .formgrid .wide {
    grid-column: 1 / -1;
  }
  .chips-ed {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
    align-items: center;
  }
  .chips-ed .chip {
    background: var(--sw-accent-soft);
    color: var(--sw-accent-text);
  }
  .chips-ed .chip::before {
    display: none;
  }
  .chips-ed .chip button {
    all: unset;
    cursor: pointer;
    display: inline-grid;
    place-items: center;
    inline-size: 18px;
    block-size: 18px;
    border-radius: 50%;
  }
  .chips-ed .chip button:hover,
  .chips-ed .chip button:focus-visible {
    background: var(--sw-surface-3);
  }
  .sect-nav {
    align-self: flex-start;
  }
  /* WKWATER-POLISH-2331: the page rules that were inline styles - a tile whose figure is an alarm, the end column of a phone row (the
     chip over the reading), its amount line, the skeleton rows, the bill log rows */
  /* a time window (01:00-05:00) is one LTR unit: it never breaks at its dash, never reads backwards in RTL */
  .tile .v .nw {
    white-space: nowrap;
    direction: ltr;
    unicode-bidi: isolate;
  }
  .tile .v.alarm {
    color: var(--sw-danger-text);
  }
  .rowend {
    flex: none;
    text-align: end;
  }
  .rowend .t2 {
    margin-block-start: var(--sw-s-1);
  }
  .li .amt {
    flex: none;
    text-align: end;
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-semibold);
    color: var(--sw-heading, var(--sw-text));
  }
  .skrow {
    padding-block: 10px;
  }
  .li.pick:focus-visible,
  table.t tr.pick:focus-visible td,
  table.t tr.go:focus-visible td {
    outline: var(--sw-focus-w) solid var(--sw-focus);
    outline-offset: calc(var(--sw-focus-w) * -1);
  }
  /* NOSCROLL-297 on the usage and alerts pages (infra-water.ts gives them the height under the tab rows): the list's card shrinks to the
     room left and scrolls inside, its header row in place; it never grows past its rows */
  @media (min-width: 900px) {
    .page.fit {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    .page.fit > .fitbox {
      flex: 0 1 auto;
      min-block-size: 160px;
      overflow: auto;
      scrollbar-width: thin;
    }
  }
  /* a sheet's form keeps its save / cancel row in view: the row sticks to the foot of the scrolling sheet body */
  .formacts {
    position: sticky;
    inset-block-end: 0;
    z-index: 2;
    margin-block-end: calc(var(--sw-s-3) * -1);
    padding-block: var(--sw-s-3);
    background: var(--sw-surface-solid, var(--sw-surface));
    box-shadow: 0 -1px 0 var(--sw-border);
  }
  .phone-only {
    display: none;
  }
  .notice {
    font-size: var(--sw-fs-sm);
    color: var(--sw-success-text, var(--sw-live-text));
  }
  .paper {
    background: var(--sw-surface-solid, var(--sw-surface));
    color: var(--sw-text);
    border: 1px solid var(--sw-border-strong);
    border-radius: var(--sw-r-md);
    padding: 18px 22px;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }
  .paper table {
    inline-size: 100%;
    border-collapse: collapse;
    font-size: var(--sw-fs-sm);
  }
  .paper th,
  .paper td {
    padding: 6px 8px;
    border-block-end: 1px solid var(--sw-border);
    text-align: start;
  }
  .paper th.n,
  .paper td.n {
    text-align: end;
  }
  .paper tfoot td {
    font-weight: var(--sw-fw-semibold);
    border-block-end: 0;
  }
  .paper .tot td {
    font-size: var(--sw-fs-md);
    font-weight: var(--sw-fw-bold);
    color: var(--sw-heading, var(--sw-text));
  }
  @media (max-width: 899px) {
    .cols.side {
      grid-template-columns: minmax(0, 1fr);
    }
    .phone-only {
      display: flex;
    }
    .desk-only {
      display: none;
    }
  }
  @media (max-width: 767px) {
    .formgrid {
      grid-template-columns: minmax(0, 1fr);
    }
    .li {
      flex-wrap: wrap;
    }
    .li .acts {
      flex-basis: 100%;
      justify-content: flex-start;
    }
  }
  @media (max-width: 1099px) {
    .dsk {
      display: none;
    }
  }
`,lt=[Ke,Zs],ce={tab:"מים",pageRow:"עמודים",offTitle:"המודול כבוי",offHint:"מוני מים מופעלים בהגדרות המערכת",toSettings:"להגדרות",forbidden:"אין הרשאה",noScreen:"אין מסך",retry:"נסה שוב",cancel:"ביטול",save:"שמירה",back:"חזרה",close:"סגירה",remove:"הסרה",add:"הוספה",loading:"טוען",csv:"ייצוא CSV",m3:"מ״ק",litre:"ליטר",lph:"ליטר לשעה",ils:"₪",search:"חיפוש מונה",view:"תצוגה",cards:"כרטיסים",table:"טבלה",addMeter:"הוספת מונה",allAreas:"כל האזורים",areas:"אזורים",fold:"כיווץ",unfold:"הרחבה",area:"אזור",tToday:"היום",tMonth:"מתחילת החודש",tReporting:"מדווחים",tOf:"מתוך {n}",tLeak:"דליפה חשודה",tMeters:"מונים",colName:"שם",colArea:"אזור",colReading:"קריאה נוכחית (מ״ק)",colToday:"היום",colMonth:"מתחילת החודש",colNight:"ספיקת לילה",colState:"מצב",todayM3:"מ״ק היום",nightOff:"כבוי",emptyMeters:"אין מונים עדיין",noResults:"לא נמצאו מונים",loadMetersError:"לא ניתן לטעון את המונים",stReporting:"מדווח",stNotReporting:"לא מדווח",stNotReportingSince:"לא מדווח מ-{t}",stPaused:"מושהה",stRetired:"הוצא משימוש",stLeak:"דליפה חשודה",stAbnormal:"צריכה חריגה",addTitle:"הוספת מונה",candSearch:"חיפוש חיישן לפי שם",candNone:"לא נמצאו חיישנים מתאימים",candRejected:"לא מתאים",meterName:"שם המונה",meterKind:"סוג",added:"המונה נוסף",kMain:"ראשי",kSub:"משני",kIrrigation:"השקיה",kCooling:"קירור",kPool:"בריכה",kOther:"אחר",cardLoadError:"לא ניתן לטעון את המונה",fArea:"אזור",fReading:"קריאה נוכחית",fLast:"דיווח אחרון",fUnit:"יחידה",fUnitValue:"מ״ק · מונה מצטבר",fKind:"סוג",fNight:"ספיקת לילה",fNightOff:"כלל הלילה כבוי (השקיה)",fRules:"כללי דליפה",fRulesDefault:"ברירת המחדל של המערכת · לילה {w}",fRulesOwn:"כללים של המונה · לילה {w}",usage:"צריכה",range:"טווח",r24h:"24 שעות",r30d:"30 ימים",r12m:"12 חודשים",chartAria:"גרף צריכה, {r}",chartError:"לא ניתן לטעון את גרף הצריכה",chartNoData:"אין נתונים לתקופה",nightNote:"ליטר לשעה · חלון הלילה {w} מודגש",openAlerts:"התראות פתוחות",epochs:"תקופות מונה",epochStart:"קריאת התחלה",epochUntil:"עד",epochActive:"פעיל",reasonFirst:"התקנה",reasonReplaced:"החלפת מונה",reasonSource:"שינוי מקור",readings:"קריאות ידניות וכיול",manualReading:"קריאה ידנית",noReadings:"אין קריאות ידניות",readingAt:"מועד הקריאה",readingValue:"קריאה",readingNote:"הערה (לא חובה)",readingSaved:"הקריאה נשמרה",readingUndo:"ביטול קריאה",readingVoided:"בוטלה",effAllocation:"הושלם פער דיווח",effRecorded:"נשמרה להשוואה",rename:"שינוי שם",renameTitle:"שינוי שם המונה",replace:"החלפת מונה",replaceFinal:"קריאה סופית של המונה הישן",replaceStart:"קריאת התחלה של המונה החדש",replaceNote:"הערה (לא חובה)",replaceBad:"צריך להזין קריאה תקינה",replacePreviewAdd:"הקריאה הסופית תוסיף {v} מ״ק למונה הישן, מהדיווח האחרון ({from}) ועד ההחלפה.",replacePreviewNone:"בלי קריאה סופית לא תתווסף צריכה למונה הישן.",replacePreviewBelow:"הקריאה הסופית נמוכה מהקריאה האחרונה במערכת ({v} מ״ק). היא תישמר להשוואה בלבד ולא תתווסף צריכה.",replacePreviewKept:"הקריאה הסופית תישמר להשוואה בלבד ולא תתווסף צריכה (אין קריאה אחרונה ברורה של המונה במערכת).",replaceTypical:"יום טיפוסי בחודש האחרון: {v} מ״ק. הצפוי לפער הזה: {e} מ״ק.",replaceOutlier:"הצריכה שתתווסף גבוהה בהרבה מהשימוש בימים האחרונים. בדקו את הקריאה.",replaceResetSeen:"המערכת זיהתה איפוס במונה ב-{at} - ייתכן שזו ההחלפה עצמה. קריאה סופית תוסיף את הצריכה פעם שנייה; אפשר להחליף בלי קריאה סופית.",replaceConfirm:"בדקתי את הקריאה, להחליף בכל זאת",replaceConfirmNeeded:"צריך לאשר שבדקתם את הקריאה הסופית",replaceUndoNote:"אפשר לבטל את הקריאה הסופית תוך {h} שעות ברשימת הקריאות, כל עוד לא הופק חיוב.",replaceCheck:"בדיקה לפני החלפה",replaceGo:"אישור והחלפה",effFinal:"קריאה סופית (החלפת מונה)",staleList:"לא ניתן לרענן כרגע. מוצג המצב האחרון שנקרא.",pause:"השהיה",resume:"חידוש",removeTitle:"הסרת המונה",removeBody:"המונה יוסר מהרשימה. הנתונים שנאספו יישמרו.",nameRequired:"צריך לכתוב שם למונה",ack:"אישור",acked:"ההתראה אושרה",snooze:"נדנוד {d}",snoozeOther:"משך נדנוד אחר",snoozeTo:"נדנוד ל...",snoozeUntil:"עד {t}",snoozedUntil:"מנודנדת עד {t}",snoozedToast:"ההתראה נודנדה ל-{d} (עד {t})",snoozeFoot:"המשכים נקבעים בהגדרות",unsnooze:"סיום נדנוד",fOpen:"פתוחות",fAll:"הכול",filter:"סינון",leakRules:"כללי דליפה",tOpen:"פתוחות",tClosedWeek:"נסגרו השבוע",tSnoozed:"מנודנדות",tRule:"כללי דליפה",ruleValue:"{lph} ליטר לשעה · {dur}",colMeter:"מונה",colKind:"סוג",colSince:"מאז",colValue:"ערך",akNight:"דליפה · ספיקה רציפה בלילה",akBurst:"פריצה",akAbnormal:"צריכה חריגה",akOffline:"לא מדווח",akHealth:"תקלה במונה",asOpen:"פתוחה",asAcked:"אושרה · {who}",asClosed:"נסגרה",asClosedBy:"נסגרה · {who}",valueRate:"{v} ליטר לשעה",valueRateTh:"{v} ליטר לשעה (סף {t})",valueAbnormal:"{v} מ״ק, רגיל {m}",emptyAlerts:"אין התראות",loadAlertsError:"לא ניתן לטעון את ההתראות",rToday:"היום",r7d:"7 ימים",rPrevMonth:"חודש קודם",tTotal:"סה״כ בטווח",tVsPrev:"לעומת התקופה הקודמת",tDailyAvg:"ממוצע יומי",tNightAvg:"ספיקת לילה ממוצעת",dailyUsage:"צריכה יומית",hourlyUsage:"צריכה לפי שעה",legendDay:"יום",legendNight:"לילה {w}",legendLeak:"דליפה חשודה",colUsage:"צריכה (מ״ק)",colShare:"חלק",colVsPrev:"לעומת הקודם",vsPrevShort:"לעומת הקודם",night:"לילה",emptyUsage:"אין נתוני צריכה עדיין",loadUsageError:"לא ניתן לטעון את הצריכה",csvDone:"הקובץ הורד",accSearch:"חיפוש חשבון או לקוח",newAccount:"חשבון חדש",tActiveAccounts:"חשבונות פעילים",tPeriodUsage:"צריכה בתקופה",tAmountSoFar:"סכום עד כה",tilesPartial:"חלקי: {n} מתוך {m} חשבונות",tDrafts:"טיוטות לבדיקה",colAccount:"חשבון",colCustomer:"לקוח",colFormula:"נוסחה",colPeriod:"תקופה",colPeriodUsage:"צריכה בתקופה (מ״ק)",colAmount:"סכום עד כה",colLastBill:"חיוב אחרון",emptyAccounts:"אין חשבונות עדיין",noAccounts:"לא נמצאו חשבונות",loadAccountsError:"לא ניתן לטעון את החשבונות",accounts:"חשבונות",tabStatus:"מצב",tabHistory:"היסטוריה",tabBills:"חיובים",edit:"עריכה",createBill:"יצירת טיוטת חיוב",accDayOf:"יום {d} מתוך {n}",tForecast:"צפי לתקופה",tNextBill:"החיוב הבא",colStartReading:"קריאה בתחילת התקופה",colCurrentReading:"קריאה נוכחית",colContribution:"תרומה",staleNote:"המונה {name} לא מדווח: הצריכה שלו לא נספרת עד שידווח שוב.",gapNote:"פער בחיובים: הימים {from} - {to} נמצאים בין חיובים שהונפקו ואינם כלולים באף חיוב.",customerCard:"כרטיס לקוח",priceCard:"מחיר",waterPrice:"מים למ״ק",sewagePrice:"ביוב למ״ק",incVat:"כולל מע״מ",exVat:"לפני מע״מ",vat:"מע״מ",autoMode:"חיוב אוטומטי",hMeasured:"נמדד",hPartial:"חלקי",hMissing:"חסר",hOpen:"פתוחה",colChange:"שינוי",colSum:"סכום",noHistory:"אין היסטוריה עדיין",noBills:"אין חיובים לחשבון",loadAccountError:"לא ניתן לטעון את החשבון",accFormNew:"חשבון חדש",accFormEdit:"עריכת חשבון",accName:"שם החשבון",accCustomer:"לקוח",accPickCustomer:"בחירת לקוח",accFormula:"נוסחת מונים",accAddPlus:"+ מונה",accAddMinus:"− מונה",accLossPreset:"הפרש כללי (אובדן ודליפות)",accPickMeter:"בחירת מונה",accMainMeter:"מונה ראשי",accTariff:"תעריף",accPeriod:"תקופה",accMonthly:"חודשית",accBimonthly:"דו-חודשית",accAnchorDay:"יום תחילת התקופה",accFirstStart:"תחילת התקופה הראשונה",accAuto:"מצב חיוב אוטומטי",accStatus:"מצב החשבון",accActive:"פעיל",accPaused:"מושהה",accDelete:"מחיקת חשבון",accDeleteBody:"החשבון יימחק. חיובים שהונפקו נשמרים.",errName:"צריך לכתוב שם",errCustomer:"צריך לבחור לקוח",errFormula:"צריך לפחות מונה אחד בסימן +",errTariff:"צריך לבחור תעריף",errDate:"תאריך לא תקין",billSearch:"חיפוש מספר או לקוח",stateFilter:"סינון לפי מצב",tBillDrafts:"טיוטות",tOpenAmount:"ממתינים לתשלום",tPaid:"שולמו",tLate:"באיחור",colNumber:"מספר",colM3:"מ״ק",colTotal:"סה״כ כולל מע״מ",colDue:"לתשלום עד",emptyBills:"אין חיובים עדיין",noBillsFound:"לא נמצאו חיובים",loadBillsError:"לא ניתן לטעון את החיובים",toAccounts:"לחשבונות",bills:"חיובים",billNo:"חיוב {no}",billDraft:"טיוטת חיוב",loadBillError:"לא ניתן לטעון את החיוב",pItem:"פריט",pQty:"כמות",pPrice:"מחיר",pAmount:"סכום",pWater:"מים",pSewage:"ביוב",pSubtotal:"סה״כ לפני מע״מ",pVat:"מע״מ {p}%",pTotal:"סה״כ לתשלום",pPeriod:"תקופה",pCustomerNo:"מספר לקוח",pIssued:"תאריך הנפקה",pDue:"לתשלום עד",pFormula:"מונים",details:"פרטים",log:"יומן",replaces:"מחליף את {no}",replacedBy:"הוחלף בחיוב המתוקן",originAuto:"נוצר אוטומטית",originManual:"נוצר ידנית",source:"מקור",sentOn:"נשלח",paidOn:"שולם",pdf:"PDF",pdfLater:"הפקת PDF לחיוב מים תתווסף בהמשך",aRecalc:"חישוב מחדש",aIssue:"הנפקה",aSent:"סימון כנשלח",aPaid:"סימון כשולם",aCorrect:"תיקון",aVoid:"ביטול חיוב",aDelete:"מחיקת טיוטה",dIssueTitle:"הנפקת חיוב",dIssueBody:"החיוב יקבל מספר. אחרי ההנפקה אי אפשר לערוך אותו, רק לבטל או לתקן.",dVoidTitle:"ביטול חיוב",dVoidBody:"החיוב יישאר ברשימה במצב בוטל. המספר לא ישמש שוב.",dVoidReason:"סיבת הביטול",dReasonRequired:"צריך לכתוב סיבה",dCorrectTitle:"תיקון חיוב",dCorrectBody:"תיווצר טיוטה מתוקנת. כשהיא תונפק, החיוב המקורי יבוטל אוטומטית.",dCorrectGo:"יצירת טיוטה מתוקנת",dSentTitle:"סימון כנשלח",dSentHow:"אופן משלוח",howEmail:"דוא״ל",howHand:"ביד",howOther:"אחר",dPaidTitle:"סימון כשולם",dPaidRef:"אסמכתה (לא חובה)",dDeleteTitle:"מחיקת טיוטה",dDeleteBody:"הטיוטה תימחק. אפשר ליצור אחרת מעמוד החשבון.",optional:"לא חובה",evCreated:"נוצרה טיוטה",evRecalculated:"חושב מחדש",evIssued:"הונפק",evSent:"סומן כנשלח",evPaid:"סומן כשולם",evVoided:"בוטל",evCorrected:"נוצר תיקון",evDeleted:"נמחק",custSearch:"חיפוש לקוח",newCustomer:"לקוח חדש",colCustNo:"מספר",colAddress:"כתובת / יחידה",colPhone:"טלפון",colEmail:"דוא״ל",colAccounts:"חשבונות",colBalance:"יתרה פתוחה",emptyCustomers:"אין לקוחות עדיין",noCustomers:"לא נמצאו לקוחות",loadCustomersError:"לא ניתן לטעון את הלקוחות",loadCustomerError:"לא ניתן לטעון את הלקוח",cName:"שם הלקוח",cNumber:"מספר לקוח",cTaxId:"ח.פ. / ע.מ. (לא חובה)",cAddress:"כתובת למשלוח החיוב",cPhone:"טלפון",cEmail:"דוא״ל",cNotes:"הערות",cNoAccounts:"אין חשבונות ללקוח",cRecentBills:"חיובים אחרונים",cDelete:"מחיקת לקוח",cDeleteBody:"הלקוח יימחק. חיובים שהונפקו שומרים עותק של פרטיו.",cDeleteRefused:"אי אפשר למחוק לקוח שיש לו חשבונות (מים או חשמל).",cShared:"כרטיס הלקוח משותף עם החשמל",errEmail:"כתובת דוא״ל לא תקינה",errCustNo:"מספר לקוח הוא ספרות בלבד",sTariffs:"תעריפי מים וביוב",sAlerts:"התראות והשהיה",sections:"חלקי ההגדרות",usedBy:"בשימוש ב-{n} חשבונות",newVersion:"גרסה חדשה",newTariff:"תעריף חדש",colFrom:"בתוקף מ-",colWaterM3:"מים למ״ק",colSewageM3:"ביוב למ״ק",colIncVat:"כולל מע״מ",current:"נוכחי",locked:"נעול",tariffName:"שם התעריף",priceMode:"המחיר מוזן",modeEx:"לפני מע״מ",modeInc:"כולל מע״מ",errPrice:"מחיר לא תקין",noTariffs:"אין תעריפים עדיין",loadTariffsError:"לא ניתן לטעון את התעריפים",delVersion:"מחיקת גרסה",delVersionConfirm:"למחוק את גרסת המחיר מ־{date}?",shared:"משותף עם החשבון",sharedTitle:"משותף עם החשמל",sharedNote:"מע״מ, פרטי העסק, מספור, תנאי תשלום ושמירת נתונים - מהגדרות החיוב של החשמל.",vatInForce:"מע״מ בתוקף",toShared:"להגדרות החיוב המשותפות",snoozeCard:"השהיית התראה (נדנוד)",snoozeDurations:"משכי נדנוד מוצעים",snoozeAddValue:"משך להוספה",snoozeUnit:"יחידה",uMin:"דקות",uHour:"שעות",uDay:"ימים",snoozeDefault:"ברירת מחדל של כפתור «נדנוד»",snoozeMax:"נדנוד מרבי",removeDuration:"הסרת {d}",keepOne:"חייב להישאר לפחות משך אחד",saved:"נשמר",rulesCard:"כללי דליפה",rWindow:"חלון לילה",rThreshold:"סף",rDuration:"משך",rulesReadonly:"הכללים נשארים כפי שאושרו ואינם משתנים כאן.",noConfigure:"שינוי ההגדרות זמין למנהלי מערכת",conflict:"מישהו אחר שינה בינתיים. הנתונים רועננו, נסו שוב.",hours:"{n} שעות",hour1:"שעה",hours2:"שעתיים",minutes:"{n} דקות",snoozePlain:"נדנוד",snoozedToastAt:"ההתראה נודנדה (עד {t})",snoozedToastPlain:"ההתראה נודנדה",alertsUnreadable:"לא ניתן לקרוא את ההגדרות השמורות, ולכן אי אפשר לשנות אותן כאן.",accFormLoadError:"לא ניתן לטעון את פרטי החשבון. סגרו ונסו שוב.",fRulesUnknown:"חלון הלילה של ההתקנה אינו זמין לצפייה",nightNoteNoWindow:"ליטר לשעה"},Xe=ds("en","water/i18n","en");function ue(){return(typeof document<"u"?(document.documentElement?.lang||"").toLowerCase():"").startsWith("en")?"en":"he"}const Qs={he:ce,en:Xe};function s(t,e,a=ue()){const i=Qs[a][t]??ce[t]??t;return e?i.replace(/\{(\w+)\}/g,(r,o)=>o in e?String(e[o]):r):i}cs("water/i18n",{he:ce,en:Xe});const Xs=new Intl.NumberFormat(Ut(),{minimumFractionDigits:3,maximumFractionDigits:3});new Intl.NumberFormat(Ut(),{maximumFractionDigits:1});const ta=new Intl.NumberFormat(Ut(),{minimumFractionDigits:2,maximumFractionDigits:2});function _(t){if(t==null||t==="")return"-";const e=typeof t=="number"?t:Number(t);return Number.isFinite(e)?Xs.format(e):"-"}function x(t){if(t==null||t==="")return"";const e=typeof t=="number"?t:Number(t);return Number.isFinite(e)?`${ta.format(e)} ₪`:""}function ke(t){const e=t.filter(a=>a!=null&&a!==""&&Number.isFinite(Number(a)));return e.length?e.reduce((a,i)=>a+Number(i),0):null}const wt={draft:{label:b("טיוטה"),cls:"c-mut"},issued:{label:b("הונפק"),cls:"c-acc"},sent:{label:b("נשלח"),cls:"c-warn"},paid:{label:b("שולם"),cls:"c-ok"},void:{label:b("בוטל"),cls:"c-err"}};function te(t){return t.status==="paused"?{label:b("מושהה"),cls:"c-mut"}:t.stale_meters.length?{label:b("מונה לא מדווח"),cls:"c-warn"}:{label:b("פעיל"),cls:"c-ok"}}const xe={off:b("בלי יצירה אוטומטית"),draft:b("ליצור טיוטה"),issue:b("להנפיק אוטומטית")};function ts(t,e){return`${t===1?b("חודשית"):b("דו-חודשית")} · ${b("מה-{d}",{d:e})}`}function ea(t){return{water:t.filter(e=>e.component==="water"),sewage:t.filter(e=>e.component==="sewage")}}function sa(t,e){if(t==null||e==null)return null;const a=Number(t),i=Number(e);return!Number.isFinite(a)||!Number.isFinite(i)||i<=0?null:Math.round((a-i)/i*100)}function ut(t){return t<60?b("{n} ד׳",{n:t}):t===60?b("שעה"):t<1440?t%60===0?b("{n} שעות",{n:t/60}):b("{t} שעות",{t:`${Math.floor(t/60)}:${String(t%60).padStart(2,"0")}`}):t===1440?b("יממה"):t%1440===0?b("{n} ימים",{n:t/1440}):b("{n} ימים",{n:Math.round(t/1440*10)/10})}function aa(t,e,a="Asia/Jerusalem"){return ss(t,new Date(t.getTime()+e*6e4),a)}function es(t,e,a=new Date,i="Asia/Jerusalem"){const r=t?.snoozed_until?Date.parse(t.snoozed_until):NaN;if(!Number.isFinite(r))return s("snoozedToastPlain");const o=ss(a,new Date(r),i);return e!==void 0?s("snoozedToast",{d:ut(e),t:o}):s("snoozedToastAt",{t:o})}function ss(t,e,a){const i=l=>new Intl.DateTimeFormat("en-CA",{timeZone:a,year:"numeric",month:"2-digit",day:"2-digit"}).format(l),r=new Intl.DateTimeFormat(Ut(),{timeZone:a,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).format(e),o=Math.round((Date.parse(i(e))-Date.parse(i(t)))/864e5);return o<=0?r:o===1?b("מחר {t}",{t:r}):b("{n} ימים, {t}",{n:o,t:r})}const Et={min:5,max:43200,count:12};function Ht(t){return!Number.isInteger(t.max)||t.max<Et.min||t.max>Et.max?b("המקסימום הוא בין 5 דקות ל-30 ימים."):!t.durations.length||t.durations.length>Et.count?b("יש להציע בין משך אחד ל-12 משכים."):t.durations.some(e=>!Number.isInteger(e)||e<Et.min||e>t.max)?b("משך נדנוד ארוך מהמקסימום."):t.durations.includes(t.default)?null:b("ברירת המחדל חייבת להיות אחד מהמשכים המוצעים.")}function ia(t,e){return Math.round(t*(e==="min"?1:e==="hour"?60:1440))}function ra(t,e,a,i){const r=Number(t)+Number(e);return Number.isFinite(r)?a==="inc_vat"?Math.round(r*100)/100:i===null?null:Math.round(r*(1+Number(i)/100)*100)/100:null}function ee(t){const e=t;if(!e||typeof e!="object")return null;if(typeof e.m=="string")return[{sign:1,meter_id:e.m}];if((e.op==="+"||e.op==="-")&&Array.isArray(e.args)&&e.args.length>=2){const a=e.args.map(o=>ee(o));if(a.some(o=>o===null))return null;const[i,...r]=a;return[...i,...r.flatMap(o=>e.op==="-"?o.map(l=>({...l,sign:l.sign*-1})):o)]}return null}function Se(t){const e=new Set,a=t.filter(l=>l.meter_id&&!e.has(l.meter_id)&&e.add(l.meter_id)),i=a.filter(l=>l.sign>0),r=a.filter(l=>l.sign<0);if(!i.length)return null;let o={m:i[0].meter_id};for(const l of i.slice(1))o={op:"+",args:[o,{m:l.meter_id}]};for(const l of r)o={op:"-",args:[o,{m:l.meter_id}]};return o}function na(t,e){return(t.state==="issued"||t.state==="sent")&&!!t.due_date&&t.due_date<e}var oa=Object.defineProperty,la=Object.getOwnPropertyDescriptor,S=(t,e,a,i)=>{for(var r=i>1?void 0:i?la(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&oa(e,a,r),r};const D="/infra/water/accounts",se=t=>n`<span class="chip ${t.cls}" data-tone=${je(t.cls)}>${t.label}</span>`,qt=t=>n`<span class="chip ${wt[t.state].cls}" data-tone=${je(wt[t.state].cls)} data-bill-state=${t.state}>${wt[t.state].label}</span>`,It=t=>t?`${q(t.from)} - ${q(t.to)}`:"-";function da(t,e,a){const i=[{key:"name",label:s("colAccount"),render:r=>n`<a class="t1" href=${`#${D}/${r.id}`} @click=${o=>o.stopPropagation()}>${r.name}</a>`},{key:"customer",label:s("colCustomer"),render:r=>r.customer?.name??"-"},{key:"formula",label:s("colFormula"),kind:["muted","truncate"],hideBelow:"tablet",render:r=>r.formula.sentence_he,cellTitle:r=>r.formula.sentence_he},{key:"period",label:s("colPeriod"),render:r=>ts(r.period_months,r.period_anchor_day)},{key:"m3",label:s("colPeriodUsage"),kind:"num",render:r=>_(e[r.id]?.m3_so_far??null)}];return t&&i.push({key:"amount",label:s("colAmount"),kind:"num",render:r=>e[r.id]?.amount_so_far!==void 0?x(e[r.id]?.amount_so_far):""},{key:"last",label:s("colLastBill"),kind:"status",render:r=>a(r)}),i.push({key:"state",label:s("colState"),kind:"status",render:r=>se(te(r))}),i}const ca=()=>[{key:"name",label:s("colMeter"),render:t=>n`<b>${Number(t.coefficient)<0?"− ":""}${t.name}</b>${t.reporting?d:n` <span class="chip" data-tone="warn">${s("stNotReporting")}</span>`}`},{key:"start",label:s("colStartReading"),kind:"num",render:t=>_(t.start_m3)},{key:"current",label:s("colCurrentReading"),kind:"num",render:t=>_(t.current_m3)},{key:"usage",label:s("colUsage"),kind:"num",render:t=>_(t.consumption_m3)},{key:"contribution",label:s("colContribution"),kind:"num",render:t=>_(t.contribution_m3)}],yt=(t=6)=>n`<div class="card" aria-busy="true">${Array.from({length:t},()=>n`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div>`,ua=()=>oe(),ha=()=>`${ua().slice(0,8)}01`,Ce=()=>({name:"",customer_id:"",terms:[{sign:1,meter_id:""}],keepAst:null,tariff_id:"",period_months:1,period_anchor_day:1,first_period_start:ha(),auto_mode:"draft",status:"active"});let k=class extends rt{constructor(){super(...arguments),this.bubbleSkin=new pt(this),this.segments=[],this.params=new URLSearchParams,this.access=et(),this.st="loading",this.rows=[],this.drafts=null,this.statuses={},this.q="",this.acc=null,this.formOf=null,this.formSeq=0,this.accSt="loading",this.status=null,this.history=null,this.bills=null,this.error="",this.busy=!1,this.form=Ce(),this.errs={},this.customers=[],this.tariffs=[],this.meters=[],this.confirmDel=!1,this.shown=""}connectedCallback(){super.connectedCallback(),this.stop=nt(t=>this.access=t)}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}willUpdate(t){if(!t.has("segments"))return;const[e,a]=this.segments,i=`${e??""}/${a??""}`;if(i===this.shown)return;const r=this.shown.split("/")[0];this.shown=i,this.error="",this.errs={},this.confirmDel=!1,e?e==="new"?this.openForm(null):((e!==r||!this.acc)&&this.loadAccount(e),a==="edit"&&this.openForm(e),a==="history"&&!this.history&&this.loadHistory(e),a==="bills"&&!this.bills&&this.access.bills&&this.loadBills(e)):this.loadList()}async loadList(){this.st="loading";try{const t=await v.listAccounts();this.rows=t.items,this.drafts=t.summary.drafts,this.st="ready";const e={};await Promise.all(t.items.slice(0,60).map(async a=>e[a.id]=await v.accountStatus(a.id).catch(()=>null))),this.statuses=e}catch{this.st="error"}}async loadAccount(t){this.accSt="loading",this.history=null,this.bills=null;try{const[e,a]=await Promise.all([v.account(t),v.accountStatus(t).catch(()=>null)]);this.acc=e,this.status=a,this.accSt="ready";const i=this.segments[1];i==="history"&&this.loadHistory(t),i==="bills"&&this.access.bills&&this.loadBills(t)}catch(e){this.error=N(e),this.accSt="error"}}async loadHistory(t){try{this.history=(await v.accountHistory(t)).periods}catch{this.history=[]}}async loadBills(t){try{this.bills=(await v.accountBills(t)).items}catch{this.bills=[]}}async openForm(t){const e=++this.formSeq;this.errs={},this.error="",this.form=Ce(),this.formOf=null;const[a,i,r]=await Promise.all([v.listCustomers().then(o=>o.items).catch(()=>[]),v.listTariffs().then(o=>o.items).catch(()=>[]),w.listMeters().catch(()=>[])]);if(this.customers=a,this.tariffs=i,this.meters=r.filter(o=>o.status!=="retired"),e===this.formSeq)if(t){const o=this.acc?.id===t?this.acc:await v.account(t).catch(()=>null);if(e!==this.formSeq)return;if(o){const l=ee(o.formula.ast);this.form={name:o.name,customer_id:o.customer?.id??"",terms:l??[],keepAst:l?null:o.formula.ast,tariff_id:o.tariff.id,period_months:o.period_months,period_anchor_day:o.period_anchor_day,first_period_start:o.first_period_start,auto_mode:o.auto_mode,status:o.status},this.formOf={id:t,revision:o.revision}}else this.error=s("accFormLoadError")}else!this.form.tariff_id&&i.length===1&&(this.form={...this.form,tariff_id:i[0].id})}setF(t,e){this.form={...this.form,[t]:e},this.errs[t]&&(this.errs={...this.errs,[t]:""})}setTerm(t,e){const a=this.form.terms.map((i,r)=>r===t?{...i,...e}:i);this.form={...this.form,terms:a,keepAst:null},this.errs={...this.errs,formula:""}}async lossPreset(){const t=this.form.terms.find(e=>e.sign>0&&e.meter_id)?.meter_id??this.meters.find(e=>e.kind==="main")?.id??this.meters[0]?.id;if(t)try{const e=await v.preset("main_minus_subs",this.meters.map(i=>i.id),t),a=ee(e.ast);a&&(this.form={...this.form,terms:a,keepAst:null,name:this.form.name||s("accLossPreset")})}catch(e){this.error=N(e)}}validate(){const t=this.form,e={};return t.name.trim()||(e.name=s("errName")),t.customer_id||(e.customer_id=s("errCustomer")),!t.keepAst&&!Se(t.terms)&&(e.formula=s("errFormula")),t.tariff_id||(e.tariff_id=s("errTariff")),/^\d{4}-\d{2}-\d{2}$/.test(t.first_period_start)||(e.first_period_start=s("errDate")),this.errs=e,!Object.keys(e).length}async save(t){const e=this.formOf;if(t&&e?.id!==t||this.busy||!this.validate())return;const a=this.form,i={name:a.name.trim(),customer_id:a.customer_id,tariff_id:a.tariff_id,period_months:a.period_months,period_anchor_day:a.period_anchor_day,first_period_start:a.first_period_start,auto_mode:a.auto_mode,...a.keepAst?{}:{formula:{ast:Se(a.terms)}}};this.busy=!0,this.error="";try{if(t&&e){const r=await v.updateAccount(t,{...i,status:a.status,base_revision:e.revision});this.acc=r,g(`${D}/${r.id}`),this.loadAccount(r.id)}else{const r=await v.createAccount(i);g(`${D}/${r.id}`)}}catch(r){this.error=N(r)}finally{this.busy=!1}}async removeRecord(){if(!(!this.acc||this.busy)){this.busy=!0;try{await v.deleteAccount(this.acc.id,this.acc.revision),this.acc=null,g(D)}catch(t){this.error=N(t),this.confirmDel=!1}finally{this.busy=!1}}}fld(t,e,a,i=!1){return n`<div class="fld ${i?"wide":""}"><label for="wa-${t}">${e}</label>${a}${this.errs[t]?n`<div class="msg" role="alert" data-field-error=${t}>${this.errs[t]}</div>`:d}</div>`}renderForm(t){const e=this.form;if(t&&this.formOf?.id!==t)return n`<sw-sheet open wide solid .heading=${s("accFormEdit")} data-account-form data-form-loading @close=${()=>g(`${D}/${t}`)}>
        <div class="col">${this.error?n`<div class="alert err" role="alert" data-form-error>${this.error}</div>`:yt(5)}
          <div class="row formacts"><sw-button variant="primary" data-save disabled>${s("save")}</sw-button><sw-button @click=${()=>g(`${D}/${t}`)}>${s("cancel")}</sw-button></div></div></sw-sheet>`;const a=i=>n`<option value="" ?selected=${!i}>${s("accPickMeter")}</option>${this.meters.map(r=>n`<option value=${r.id} ?selected=${r.id===i}>${r.display_name}</option>`)}`;return n`<sw-sheet open wide solid .heading=${s(t?"accFormEdit":"accFormNew")} data-account-form @close=${()=>g(t?`${D}/${t}`:D)}>
      <div class="col">
        <div class="formgrid">
          ${this.fld("name",s("accName"),n`<input id="wa-name" name="name" class=${this.errs.name?"err":""} .value=${e.name} @input=${i=>this.setF("name",i.target.value)} />`,!0)}
          ${this.fld("customer_id",s("accCustomer"),n`<select id="wa-customer_id" name="customer_id" @change=${i=>this.setF("customer_id",i.target.value)}><option value="" ?selected=${!e.customer_id}>${s("accPickCustomer")}</option>${this.customers.map(i=>n`<option value=${i.id} ?selected=${i.id===e.customer_id}>${i.name} · ${i.customer_number}</option>`)}</select>`)}
          ${this.fld("tariff_id",s("accTariff"),n`<select id="wa-tariff_id" name="tariff_id" @change=${i=>this.setF("tariff_id",i.target.value)}><option value="" ?selected=${!e.tariff_id}>-</option>${this.tariffs.map(i=>n`<option value=${i.id} ?selected=${i.id===e.tariff_id}>${i.name}</option>`)}</select>`)}
        </div>
        <div class="fld"><span class="lbl">${s("accFormula")}</span>
          ${e.keepAst&&this.acc?n`<div class="mut" data-formula-kept>${this.acc.formula.sentence_he}</div>`:d}
          <div class="list" data-formula-terms>${e.terms.map((i,r)=>n`<div class="row" style="flex-wrap:nowrap" data-term=${r}>
            <sw-segmented label=${s("accFormula")} value=${i.sign>0?"+":"-"} @change=${o=>this.setTerm(r,{sign:o.detail.value==="+"?1:-1})}
            .options=${[{value:"+",label:"+",attrs:{"data-sign":"+"}},{value:"-",label:"−",attrs:{"data-sign":"-"}}]}></sw-segmented>
            <select aria-label=${s("accPickMeter")} style="flex:1" @change=${o=>this.setTerm(r,{meter_id:o.target.value})}>${a(i.meter_id)}</select>
            <sw-button variant="ghost" size="sm" iconOnly icon="close" label=${s("remove")} @click=${()=>this.form={...this.form,terms:e.terms.filter((o,l)=>l!==r),keepAst:null}}></sw-button></div>`)}</div>
          <div class="row">
            <sw-button size="sm" data-add-plus @click=${()=>this.form={...e,terms:[...e.terms,{sign:1,meter_id:""}],keepAst:null}}>${s("accAddPlus")}</sw-button>
            <sw-button size="sm" data-add-minus @click=${()=>this.form={...e,terms:[...e.terms,{sign:-1,meter_id:""}],keepAst:null}}>${s("accAddMinus")}</sw-button>
            <span class="sp"></span>
            <sw-button size="sm" data-loss-preset ?disabled=${!this.meters.length} @click=${()=>void this.lossPreset()}>${s("accLossPreset")}</sw-button></div>
          ${this.errs.formula?n`<div class="msg" role="alert" data-field-error="formula">${this.errs.formula}</div>`:d}</div>
        <div class="formgrid">
          <div class="fld"><span class="lbl">${s("accPeriod")}</span><sw-segmented label=${s("accPeriod")} value=${String(e.period_months)} @change=${i=>this.setF("period_months",Number(i.detail.value))}
            .options=${[{value:"1",label:s("accMonthly")},{value:"2",label:s("accBimonthly")}]}></sw-segmented></div>
          ${this.fld("period_anchor_day",s("accAnchorDay"),n`<input id="wa-period_anchor_day" type="number" min="1" max="31" class="ltr" .value=${String(e.period_anchor_day)} @input=${i=>this.setF("period_anchor_day",Math.min(31,Math.max(1,Number(i.target.value)||1)))} />`)}
          ${this.fld("first_period_start",s("accFirstStart"),n`<input id="wa-first_period_start" type="date" lang=${qe()} class="ltr ${this.errs.first_period_start?"err":""}" .value=${e.first_period_start} @change=${i=>this.setF("first_period_start",i.target.value)} />`)}
          ${this.fld("auto_mode",s("accAuto"),n`<select id="wa-auto_mode" @change=${i=>this.setF("auto_mode",i.target.value)}>${["off","draft","issue"].map(i=>n`<option value=${i} ?selected=${i===e.auto_mode}>${xe[i]}</option>`)}</select>`)}
          ${t?n`<div class="fld"><span class="lbl">${s("accStatus")}</span><sw-segmented label=${s("accStatus")} value=${e.status} @change=${i=>this.setF("status",i.detail.value)}
            .options=${[{value:"active",label:s("accActive")},{value:"paused",label:s("accPaused")}]}></sw-segmented></div>`:d}
        </div>
        ${this.error?n`<div class="alert err" role="alert">${this.error}</div>`:d}
        <div class="row formacts"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save(t)}>${s("save")}</sw-button>
          <sw-button @click=${()=>g(t?`${D}/${t}`:D)}>${s("cancel")}</sw-button><span class="sp"></span>
          ${t?n`<sw-button variant="danger" data-delete @click=${()=>this.confirmDel=!0}>${s("accDelete")}</sw-button>`:d}</div>
      </div>
      <elec-dialog heading=${s("accDelete")} ?open=${this.confirmDel} data-dialog="delete-account" @close=${()=>this.confirmDel=!1}>
        <div>${s("accDeleteBody")}</div>
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.removeRecord()}>${s("accDelete")}</sw-button>
        <sw-button slot="actions" @click=${()=>this.confirmDel=!1}>${s("cancel")}</sw-button>
      </elec-dialog>
    </sw-sheet>`}renderList(){const t=this.access.bills,e=this.q.trim(),a=this.rows.filter(p=>!e||p.name.includes(e)||(p.customer?.name??"").includes(e)),i=n`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-acc-search placeholder=${s("accSearch")} aria-label=${s("accSearch")} .value=${this.q} @input=${p=>this.q=p.target.value} /></label>
      <span class="sp"></span>
      ${this.access.manage?n`<sw-button variant="primary" icon="plus" data-new-account @click=${()=>g(`${D}/new`)}>${s("newAccount")}</sw-button>`:d}
    </div>`;if(this.st==="loading")return n`<div class="page" data-water="accounts" data-state="loading">${i}${yt()}</div>`;if(this.st==="error")return n`<div class="page" data-water="accounts" data-state="error"><sw-state-panel state="error" heading=${s("loadAccountsError")} actionLabel=${s("retry")} @action=${()=>void this.loadList()}></sw-state-panel></div>`;if(!this.rows.length)return n`<div class="page" data-water="accounts" data-state="empty"><sw-state-panel icon="drop" state="empty" heading=${s("emptyAccounts")}>${this.access.manage?n`<sw-button variant="primary" data-new-account @click=${()=>g(`${D}/new`)}>${s("newAccount")}</sw-button>`:d}</sw-state-panel></div>`;const r=this.statuses,o=ke(this.rows.map(p=>r[p.id]?.m3_so_far)),l=ke(this.rows.map(p=>r[p.id]?.amount_so_far)),u=this.rows.filter(p=>r[p.id]!=null).length,h=u<this.rows.length?n`<div class="mut" data-tiles-partial>${s("tilesPartial",{n:u,m:this.rows.length})}</div>`:d,y=n`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${s("tActiveAccounts")}</div><div class="v"><span class="num">${this.rows.filter(p=>p.status==="active").length}</span></div></div>
      <div class="tile"><div class="k">${s("tPeriodUsage")}</div><div class="v"><span class="num">${_(o)}</span><span class="u">${s("m3")}</span></div>${h}</div>
      ${t?n`<div class="tile"><div class="k">${s("tAmountSoFar")}</div><div class="v"><span class="num">${l===null?"-":x(l).replace(" ₪","")}</span><span class="u">₪</span></div>${h}</div>
        <div class="tile"><div class="k">${s("tDrafts")}</div><div class="v"><span class="num">${this.drafts??0}</span></div></div>`:d}
    </div>`,m=p=>p.last_bill?n`${p.last_bill.number?n`<span class="num">${p.last_bill.number}</span>`:s("tBillDrafts")} ${qt(p.last_bill)}`:n`<span class="mut">-</span>`,B=a.length?n`<sw-table class="t card flush desk-only" data-acc-table no-focus-rows .columns=${da(t,r,m)} .rows=${a}
          .rowAttrs=${p=>({"data-account-row":String(p.id)})} @row-select=${p=>g(`${D}/${p.detail.id}`)}></sw-table>
        <div class="list phone-only" style="flex-direction:column" data-acc-rows>${a.map(p=>n`<a class="li" href=${`#${D}/${p.id}`} data-account-row=${p.id}>
          <div class="grow"><div class="t1">${p.name}</div><div class="t2">${p.customer?.name??""} · <span class="num">${_(r[p.id]?.m3_so_far??null)}</span> ${s("m3")}${t&&r[p.id]?.amount_so_far?n` · <span class="num">${x(r[p.id]?.amount_so_far)}</span>`:d}</div></div>${se(te(p))}</a>`)}</div>`:n`<sw-state-panel icon="search" state="empty" compact heading=${s("noAccounts")}></sw-state-panel>`;return n`<div class="page" data-water="accounts" data-state="ready">${i}${y}${B}</div>`}renderStatus(t){const e=this.status,a=this.access.bills,i=n`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${s("tPeriodUsage")}</div><div class="v"><span class="num">${_(e?.m3_so_far??null)}</span><span class="u">${s("m3")}</span></div></div>
      <div class="tile"><div class="k">${s("colPeriod")}</div><div class="v"><span class="num" style="font-size:var(--sw-fs-md)">${e?.day_of_period&&e.days?s("accDayOf",{d:e.day_of_period,n:e.days}):"-"}</span></div></div>
      <div class="tile"><div class="k">${s("tForecast")}</div><div class="v"><span class="num">${_(e?.m3_forecast??null)}</span><span class="u">${s("m3")}</span></div></div>
      ${a?n`<div class="tile"><div class="k">${s("tAmountSoFar")}</div><div class="v"><span class="num">${e?.amount_so_far?x(e.amount_so_far).replace(" ₪",""):"-"}</span><span class="u">₪</span></div></div>`:d}
    </div>`,r=n`<sw-table class="t card flush" static-rows data-acc-meters .columns=${ca()} .rows=${e?.meters??[]}
      .rowAttrs=${h=>({"data-acc-meter":String(h.meter_id)})}></sw-table>`,o=t.tariff,l=n`<div class="col">
      <div class="card"><div class="hd"><b>${s("customerCard")}</b></div><dl class="kv"><dt>${s("cName")}</dt><dd>${t.customer?.name??"-"}</dd><dt>${s("cNumber")}</dt><dd class="num">${t.customer?.customer_number??"-"}</dd>${t.customer?.address?n`<dt>${s("cAddress")}</dt><dd>${t.customer.address}</dd>`:d}</dl></div>
      <div class="card"><div class="hd"><b>${s("priceCard")}</b></div><dl class="kv"><dt>${s("accTariff")}</dt><dd>${o.name}</dd>
        ${a&&o.water_price!=null?n`<dt>${s("waterPrice")}</dt><dd class="num">${x(o.water_price)}</dd><dt>${s("sewagePrice")}</dt><dd class="num">${x(o.sewage_price)}</dd><dt>${s("colIncVat")}</dt><dd class="num">${o.price_inc_vat?x(o.price_inc_vat):"-"}</dd>`:d}
        <dt>${s("autoMode")}</dt><dd>${xe[t.auto_mode]}</dd></dl></div>
      <div class="card"><div class="hd"><b>${s("tNextBill")}</b></div><dl class="kv"><dt>${s("colPeriod")}</dt><dd class="num">${It(t.next_period)}</dd><dt>${s("accPeriod")}</dt><dd>${ts(t.period_months,t.period_anchor_day)}</dd></dl></div>
    </div>`,u=(e?.billing_gaps??[]).map(h=>n`<div class="alert warn" role="status" data-billing-gap=${h.from}><span class="x" aria-hidden="true">!</span><div>${s("gapNote",{from:q(h.from),to:q(h.to)})}</div></div>`);return n`${i}${(e?.stale??[]).map(h=>n`<div class="alert warn" role="status"><span class="x" aria-hidden="true">!</span><div>${s("staleNote",{name:h.name})}</div></div>`)}${u}<div class="cols side"><div class="col"><div class="mut">${t.formula.sentence_he}</div>${r}</div>${l}</div>`}renderHistory(){const t=this.history;if(!t)return yt(4);if(!t.length)return n`<sw-state-panel icon="history" state="empty" compact heading=${s("noHistory")}></sw-state-panel>`;const e={measured:s("hMeasured"),partial:s("hPartial"),missing:s("hMissing"),open:s("hOpen")},a=t.map((r,o)=>{const l=t[o+1]?.m3;return{...r,change:sa(r.m3,l)}}),i=[{key:"period",label:s("colPeriod"),render:r=>n`<span class="num">${It(r)}</span>`},{key:"m3",label:s("colM3"),kind:"num",render:r=>_(r.m3)},{key:"change",label:s("colChange"),kind:"num",render:r=>n`<span part=${r.change===null||r.change===0?d:r.change>0?"up":"down"}>${r.change===null?"-":`${r.change>0?"+":""}${r.change}%`}</span>`},{key:"status",label:s("colState"),render:r=>e[r.status]}];return this.access.bills&&i.push({key:"sum",label:s("colSum"),kind:"num",render:r=>r.bill?.total?x(r.bill.total):"-"}),n`<sw-table class="t card flush" static-rows data-acc-history .columns=${i} .rows=${a}></sw-table>`}renderBills(){if(!this.access.bills)return n`<sw-state-panel state="forbidden" compact></sw-state-panel>`;const t=this.bills;return t?t.length?he(t,!1):n`<sw-state-panel icon="list" state="empty" compact heading=${s("noBills")}></sw-state-panel>`:yt(4)}async createDraft(t){if(!this.busy){this.busy=!0,this.error="";try{const e=await v.createBill(t.id);g(`/infra/water/bills/${e.id}`)}catch(e){this.error=N(e)}finally{this.busy=!1}}}renderAccount(t,e){if(this.accSt==="loading"&&this.acc?.id!==t)return n`<div class="page" data-water="account" data-state="loading">${yt(5)}</div>`;if(this.accSt==="error"||!this.acc)return n`<div class="page" data-water="account" data-state="error"><div class="backrow"><a class="btn ghost sm" href=${`#${D}`}><sw-icon name="chevronBack" size="13"></sw-icon>${s("accounts")}</a></div>
        <sw-state-panel state="error" heading=${s("loadAccountError")} hint=${this.error} actionLabel=${s("retry")} @action=${()=>void this.loadAccount(t)}></sw-state-panel></div>`;const a=this.acc,i=e==="history"||e==="bills"?e:"status";return n`<div class="page" data-water="account" data-state="ready" data-account-id=${a.id}>
      <div class="backrow"><a class="btn ghost sm" href=${`#${D}`} data-back><sw-icon name="chevronBack" size="13"></sw-icon>${s("accounts")}</a><b class="h3">${a.name}</b>${se(te(a))}<span class="sp"></span>
        ${this.access.bills?n`<sw-button data-create-bill ?disabled=${this.busy} @click=${()=>void this.createDraft(a)}>${s("createBill")}</sw-button>`:d}
        ${this.access.manage?n`<sw-button icon="edit" data-edit @click=${()=>g(`${D}/${a.id}/edit`)}>${s("edit")}</sw-button>`:d}</div>
      <sw-segmented label=${s("accounts")} data-acc-tabs style="align-self:flex-start" value=${i} @change=${r=>g(r.detail.value==="status"?`${D}/${a.id}`:`${D}/${a.id}/${r.detail.value}`)}
        .options=${[{value:"status",label:s("tabStatus")},{value:"history",label:s("tabHistory")},...this.access.bills?[{value:"bills",label:s("tabBills")}]:[]]}></sw-segmented>
      ${this.error&&!this.segments.includes("edit")?n`<div class="alert err" role="alert">${this.error}</div>`:d}
      ${i==="status"?this.renderStatus(a):i==="history"?this.renderHistory():this.renderBills()}
    </div>`}render(){if(!this.access.view)return n`<sw-state-panel state="forbidden" data-water="accounts" data-state="forbidden"></sw-state-panel>`;const[t,e]=this.segments;return t?t==="new"?n`${this.renderList()}${this.access.manage?this.renderForm(null):d}`:n`${this.renderAccount(t,e??"")}${e==="edit"&&this.access.manage?this.renderForm(t):d}`:this.renderList()}};k.styles=[lt,ot];S([M({attribute:!1})],k.prototype,"segments",2);S([M({attribute:!1})],k.prototype,"params",2);S([c()],k.prototype,"access",2);S([c()],k.prototype,"st",2);S([c()],k.prototype,"rows",2);S([c()],k.prototype,"drafts",2);S([c()],k.prototype,"statuses",2);S([c()],k.prototype,"q",2);S([c()],k.prototype,"acc",2);S([c()],k.prototype,"formOf",2);S([c()],k.prototype,"accSt",2);S([c()],k.prototype,"status",2);S([c()],k.prototype,"history",2);S([c()],k.prototype,"bills",2);S([c()],k.prototype,"error",2);S([c()],k.prototype,"busy",2);S([c()],k.prototype,"form",2);S([c()],k.prototype,"errs",2);S([c()],k.prototype,"customers",2);S([c()],k.prototype,"tariffs",2);S([c()],k.prototype,"meters",2);S([c()],k.prototype,"confirmDel",2);k=S([st("water-accounts-page")],k);const pa=()=>[{key:"number",label:s("colNumber"),render:t=>n`<a class="t1" href=${`#/infra/water/bills/${t.id}`} @click=${e=>e.stopPropagation()}><span class="num">${t.number??s("tBillDrafts")}</span></a>`},{key:"customer",label:s("colCustomer"),render:t=>t.customer.name??"-"},{key:"account",label:s("colAccount"),render:t=>t.account_name},{key:"period",label:s("colPeriod"),render:t=>n`<span class="num">${It(t.period)}</span>`},{key:"m3",label:s("colM3"),kind:"num",render:t=>_(t.m3)},{key:"total",label:s("colTotal"),kind:"num",render:t=>t.total!==void 0?x(t.total):""},{key:"due",label:s("colDue"),render:t=>n`<span class="num">${t.due_date?q(t.due_date):"-"}</span>`},{key:"state",label:s("colState"),kind:"status",render:t=>qt(t)}];function he(t,e){const a=i=>g(`/infra/water/bills/${i.id}`);return n`<sw-table class="t card flush ${e?"":"desk-only"}" data-bill-table no-focus-rows .columns=${pa()} .rows=${t}
      .rowAttrs=${i=>({"data-bill-row":String(i.id)})} @row-select=${i=>a(i.detail.row)}></sw-table>
    ${e?d:n`<div class="list phone-only" style="flex-direction:column" data-bill-rows>${t.map(i=>n`<a class="li" href=${`#/infra/water/bills/${i.id}`} data-bill-row=${i.id}>
      <div class="grow"><div class="t1"><span class="num">${i.number??s("tBillDrafts")}</span> · ${i.customer.name??""}</div><div class="t2">${i.account_name} · <span class="num">${It(i.period)}</span> · <span class="num">${_(i.m3)}</span> ${s("m3")}</div></div>
      <div class="rowend">${qt(i)}<div class="t2 num">${i.total!==void 0?x(i.total):""}</div></div></a>`)}</div>`}`}var ma=Object.defineProperty,fa=Object.getOwnPropertyDescriptor,Dt=(t,e,a,i)=>{for(var r=i>1?void 0:i?fa(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&ma(e,a,r),r};const K=t=>t==null?"-":_(t/1e3),At=t=>t==="off"?s("nightOff"):t==null?"-":String(t),ae={main:"kMain",sub:"kSub",irrigation:"kIrrigation",cooling:"kCooling",pool:"kPool",other:"kOther"},Rt=t=>t in ae?s(ae[t]):t,as=Object.keys(ae),ie=["night_flow","burst"];function zt(t,e){const a=e.filter(i=>i.meter_id===t&&!i.closed_at);return a.some(i=>ie.includes(i.kind))?"leak":a.some(i=>i.kind==="abnormal")?"abnormal":null}function is(t,e){return e==="leak"?n`<span class="chip c-err" data-tone="bad" data-status="leak">${s("stLeak")}</span>`:e==="abnormal"?n`<span class="chip c-warn" data-tone="warn" data-status="abnormal">${s("stAbnormal")}</span>`:t.state==="reporting"?n`<span class="chip c-ok" data-tone="ok" data-status="reporting">${s("stReporting")}</span>`:t.state==="paused"?n`<span class="chip c-mut" data-status="paused">${s("stPaused")}</span>`:t.state==="retired"?n`<span class="chip c-mut" data-status="retired">${s("stRetired")}</span>`:n`<span class="chip c-warn" data-tone="warn" data-status="not_reporting">${t.last_report_at?s("stNotReportingSince",{t:_s(t.last_report_at)}):s("stNotReporting")}</span>`}const ze={night_flow:"akNight",burst:"akBurst",abnormal:"akAbnormal",offline:"akOffline",health:"akHealth"},Tt=t=>t in ze?s(ze[t]):t,Mt=t=>typeof t=="number"&&Number.isFinite(t)?t:typeof t=="string"&&t.trim()!==""&&Number.isFinite(Number(t))?Number(t):null,Lt=new Intl.NumberFormat("en-US",{maximumFractionDigits:1});function Ft(t){const e=t.value??{};if(t.kind==="night_flow"||t.kind==="burst"){const a=Mt(e.floor_lph??e.rate_lph),i=Mt(e.threshold_lph);return a===null?"-":i===null?s("valueRate",{v:Lt.format(a)}):s("valueRateTh",{v:Lt.format(a),t:Lt.format(i)})}if(t.kind==="abnormal"){const a=Mt(e.today_l),i=Mt(e.median_l);return a===null?"-":s("valueAbnormal",{v:_(a/1e3),m:i===null?"-":_(i/1e3)})}return"-"}function Pe(t){return t.closed_at?n`<span class="chip c-ok" data-tone="ok" data-event-state="closed">${t.ack_by_display?s("asClosedBy",{who:t.ack_by_display}):s("asClosed")}</span>`:t.snoozed_until?n`<span class="chip c-mut" data-event-state="snoozed">${s("snoozedUntil",{t:Ye(t.snoozed_until,new Date,V())})}</span>`:t.ack_at?n`<span class="chip c-acc" data-tone="info" data-event-state="acked">${s("asAcked",{who:t.ack_by_display??""})}</span>`:n`<span class="chip ${t.severity==="alarm"||ie.includes(t.kind)?"c-err":"c-warn"}" data-tone=${t.severity==="alarm"||ie.includes(t.kind)?"bad":"warn"} data-event-state="open">${s("asOpen")}</span>`}function rs(t,e,a=r=>Lt.format(r),i=640){const r=Math.max(320,Math.round(i)),o=170,l=26;if(!t.length)return n`<div class="mut">${s("chartNoData")}</div>`;const u=Math.max(...t.map(p=>p.value),1)*1.15,h=(r-l*2)/t.length,y=Math.min(h*.64,24),m=Math.ceil(t.length/12),B=t.reduce((p,Q,at)=>Q.value>t[p].value?at:p,0);return n`<svg class="chart" viewBox="0 0 ${r} ${o}" role="img" aria-label=${e} data-chart>
    ${t.map((p,Q)=>p.win?mt`<rect class="win" x=${r-l-(Q+1)*h} y="4" width=${h} height=${o-26} />`:d)}
    ${mt`<line x1=${l} x2=${r-l} y1=${o-22} y2=${o-22} class="grid" />`}
    ${t.map((p,Q)=>{const at=Math.max(p.value>0?2:0,p.value/u*(o-44)),f=p.night?Math.min(at,Math.max(p.night>0?2:0,p.night/u*(o-44))):0,U=r-l-(Q+1)*h+(h-y)/2,jt=Q===t.length-1,os=p.leak?"bar leak":jt?"bar hi":"bar";return mt`<rect class=${os} x=${U} y=${o-22-at} width=${y} height=${at} rx="3"><title>${p.title??`${p.label}: ${a(p.value)}`}</title></rect>
        ${f?mt`<rect class=${p.leak?"bar leak":"bar night"} x=${U} y=${o-22-f} width=${y} height=${f}><title>${p.title??`${p.label}: ${a(p.value)}`}</title></rect>`:d}
        ${Q%m===0||jt?mt`<text x=${U+y/2} y=${o-6} text-anchor="middle">${p.label}</text>`:d}
        ${jt||Q===B?mt`<text x=${U+y/2} y=${o-27-at} text-anchor="middle" class="val">${a(p.value)}</text>`:d}`})}
  </svg>`}let ht=class extends rt{constructor(){super(...arguments),this.settings=null,this.disabled=!1,this.open=!1,this.pos={top:0,left:0},this.onDoc=t=>{t.composedPath().includes(this)||(this.open=!1)},this.onKey=t=>{t.key==="Escape"&&(this.open=!1)}}connectedCallback(){super.connectedCallback(),document.addEventListener("click",this.onDoc,!0),document.addEventListener("keydown",this.onKey)}disconnectedCallback(){document.removeEventListener("click",this.onDoc,!0),document.removeEventListener("keydown",this.onKey),super.disconnectedCallback()}fire(t){this.open=!1,this.dispatchEvent(new CustomEvent("snooze",{detail:{minutes:t},bubbles:!0,composed:!0}))}toggle(t){t.stopPropagation();const e=t.currentTarget.getBoundingClientRect();this.pos={top:Math.min(e.bottom+4,window.innerHeight-240),left:Math.max(8,Math.min(e.left,window.innerWidth-200))},this.open=!this.open}render(){const t=this.settings;if(!t)return n`<span @click=${a=>a.stopPropagation()}><button class="btn sm" type="button" data-snooze="" ?disabled=${this.disabled} @click=${()=>this.fire(null)}><sw-icon name="bellOff" size="13"></sw-icon>${s("snoozePlain")}</button></span>`;const e=new Date;return n`<span class="snz" @click=${a=>a.stopPropagation()}>
        <button class="btn sm" type="button" data-snooze=${t.default} ?disabled=${this.disabled} @click=${()=>this.fire(t.default)}><sw-icon name="bellOff" size="13"></sw-icon>${s("snooze",{d:ut(t.default)})}</button>
        <button class="btn sm icononly" type="button" data-snooze-menu aria-haspopup="menu" aria-expanded=${this.open?"true":"false"} aria-label=${s("snoozeOther")} ?disabled=${this.disabled} @click=${a=>this.toggle(a)}><sw-icon name="chevronDown" size="13"></sw-icon></button>
      </span>
      ${this.open?n`<div class="menu" role="menu" style="top:${this.pos.top}px;left:${this.pos.left}px" data-snooze-list>
            <div class="mh">${s("snoozeTo")}</div>
            ${t.durations.filter(a=>a<=t.max).map(a=>n`<button type="button" role="menuitem" data-pick=${a} @click=${i=>{i.stopPropagation(),this.fire(a)}}>${ut(a)} <span class="mut">(${s("snoozeUntil",{t:aa(e,a,V())})})</span></button>`)}
            <div class="mh">${s("snoozeFoot")}</div>
          </div>`:d}`}};ht.styles=[Ke,Bt`
      :host {
        display: inline-flex;
      }
      .snz {
        display: inline-flex;
      }
      .snz .btn:first-child {
        border-start-end-radius: 0;
        border-end-end-radius: 0;
      }
      .snz .btn + .btn {
        border-start-start-radius: 0;
        border-end-start-radius: 0;
        margin-inline-start: -1px;
        padding-inline: 6px;
      }
      .menu {
        position: fixed;
        z-index: calc(var(--sw-z-modal, 1000) + 5);
        display: flex;
        flex-direction: column;
        min-inline-size: 150px;
        padding: 4px;
        background: var(--sw-menu-surface);
        border: 1px solid var(--sw-border-strong);
        border-radius: var(--sw-r-md);
        box-shadow: var(--sw-shadow-2, 0 8px 24px rgba(0, 0, 0, 0.18));
      }
      .menu button {
        all: unset;
        box-sizing: border-box;
        cursor: pointer;
        padding: 8px 12px;
        border-radius: var(--sw-r-sm);
        font-size: var(--sw-fs-sm);
        color: var(--sw-text);
      }
      .menu button:hover,
      .menu button:focus-visible {
        background: var(--sw-surface-2);
      }
      .menu .mh {
        padding: 6px 12px 2px;
        font-size: var(--sw-fs-xs);
        color: var(--sw-text-3);
      }
    `];Dt([M({attribute:!1})],ht.prototype,"settings",2);Dt([M({type:Boolean})],ht.prototype,"disabled",2);Dt([c()],ht.prototype,"open",2);Dt([c()],ht.prototype,"pos",2);ht=Dt([st("water-snooze")],ht);function va(t,e){try{const a=localStorage.getItem(t);return a?JSON.parse(a):e}catch{return e}}function $a(t,e){try{localStorage.setItem(t,JSON.stringify(e))}catch{}}function ns(t){return t===60?s("hour1"):t===120?s("hours2"):t%60===0?s("hours",{n:t/60}):s("minutes",{n:t})}var ga=Object.defineProperty,wa=Object.getOwnPropertyDescriptor,I=(t,e,a,i)=>{for(var r=i>1?void 0:i?wa(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&ga(e,a,r),r};const Ae={hours:"r24h",days:"r30d",months:"r12m"},De={first:"reasonFirst",replaced:"reasonReplaced",source_changed:"reasonSource"},ba=t=>String(t).padStart(2,"0"),ya=(t,e)=>{const[a,i]=e.night_from.split(":").map(Number),[r,o]=e.night_to.split(":").map(Number),l=a*60+i,u=r*60+o;return l<=u?t>=l&&t<u:t>=l||t<u};let O=class extends xs{constructor(){super("hours"),this.canAck=!1,this.rules=null,this.snooze=null,this.night=void 0,this.bars=[],this.alerts=[],this.readings=[],this.toaster=new le(this,{ms:4e3}),this.f1="",this.f2="",this.f3="",this.replacePv=null,this.replaceOk=!1,this.listsStale=!1,this.unit="m3",this.kind="",this.alertsSeq=0,this.readingsSeq=0}get notice(){return this.toaster.text}fetchDetail(){return w.meter(this.meterId)}async afterLoad(t){this.canManage&&this.loadReadings(),await this.loadAlerts(),t()&&this.loadSeries()}titles(t){return{heading:t.display_name??"",subheading:[Rt(t.kind),t.area_name,t.floor_name].filter(Boolean).join(" · ")}}texts(){return{loadError:s("cardLoadError"),retry:s("retry")}}async loadAlerts(){const t=++this.alertsSeq,e=this.meterId;let a;try{a=(await w.events("open",e)).items}catch{t===this.alertsSeq&&e===this.meterId&&(this.listsStale=!0);return}t!==this.alertsSeq||e!==this.meterId||(this.alerts=a,this.listsStale=!1)}async loadReadings(){const t=++this.readingsSeq,e=this.meterId;let a;try{a=await w.manualReadings(e)}catch{t===this.readingsSeq&&e===this.meterId&&(this.listsStale=!0);return}t!==this.readingsSeq||e!==this.meterId||(this.readings=a,this.listsStale=!1)}async fetchSeries(t,e,a,i){const r=await w.series(this.meterId,e,a,i),o=V();return()=>{const l=zt(this.meterId,this.alerts)==="leak",u=this.rules;if(t==="hours")this.bars=r.map(h=>{const y=H(new Date(h.start),o),m=u?ya(y.h*60+y.mi,u):!1;return{label:ba(y.h),value:h.litres??0,win:m,leak:m&&l}});else if(t==="days")this.bars=r.map(h=>({label:String(H(new Date(h.start),o).d),value:(h.litres??0)/1e3}));else{const h=new Map;for(const y of r){const m=H(new Date(y.start),o),B=`${m.mo}/${String(m.y).slice(2)}`;h.set(B,(h.get(B)??0)+(y.litres??0)/1e3)}this.bars=[...h.entries()].map(([y,m])=>({label:y,value:m}))}}}flash(t){this.toaster.show(t)}async act(t,e){if(!this.busy){this.busy=!0,this.actionError="";try{const a=await t();e?.(a),this.fire("changed")}catch(a){this.actionError=a instanceof gt&&a.code==="revision_conflict"?s("conflict"):N(a),a instanceof gt&&a.code==="revision_conflict"&&await this.refresh()}finally{this.busy=!1}}}ack(t){this.act(()=>w.ack(t.id),()=>{this.flash(s("acked")),this.loadAlerts()})}doSnooze(t,e){const a=this.snooze&&e!==null?e:void 0;this.act(()=>w.snooze(t.id,a),i=>{this.flash(es(i,a,new Date,V())),this.loadAlerts()})}openDlg(t){const e=this.detail;this.actionError="",this.f1=t==="rename"?e?.display_name??"":t==="replace"?e?.value_l!=null?String(e.value_l/1e3):"":t==="reading"?Bs(new Date,V()):"",this.f2=t==="replace"?"0":"",this.f3="",this.replacePv=null,this.replaceOk=!1,this.kind=e?.kind??"other",this.unit="m3",this.dlg=t}save(){const t=this.detail;if(t)if(this.dlg==="rename"){const e=this.f1.trim();if(!e)return void(this.actionError=s("nameRequired"));this.act(()=>w.patchMeter(t,{display_name:e,...this.kind!==t.kind?{kind:this.kind}:{}}),()=>{this.dlg="",this.refresh()})}else if(this.dlg==="replace"){const e=Number(this.f1.trim().replace(",",".")),a=Number(this.f2.trim().replace(",","."));if(this.f1.trim()===""||!Number.isFinite(e)||e<0||this.f2.trim()===""||!Number.isFinite(a)||a<0)return void(this.actionError=s("replaceBad"));const i={old_final_reading_l:e*1e3,new_start_reading_l:a*1e3},r=this.replacePv;if(!r)return void this.act(async()=>{this.replacePv=await w.previewReplace(t,i)});if(r.needs_confirm&&!this.replaceOk)return void(this.actionError=s("replaceConfirmNeeded"));this.act(()=>w.replaceMeter(t,{...i,note:this.f3.trim()||void 0,confirm:r.needs_confirm&&this.replaceOk}).catch(o=>{const l=o instanceof gt&&o.code==="replacement_needs_confirm"?o.body.details?.preview:void 0;throw l&&(this.replacePv=l,this.replaceOk=!1),o}),()=>{this.dlg="",this.load()})}else if(this.dlg==="reading"){const e=this.f2.trim().replace(",","."),a=Us(this.f1,V());if(!e||!Number.isFinite(Number(e))||Number(e)<0||!a)return void(this.actionError=s("replaceBad"));this.act(()=>w.addManual(t.id,{read_at:a.toISOString(),value:e,unit:this.unit,note:this.f3.trim()||void 0}),()=>{this.dlg="",this.flash(s("readingSaved")),this.loadReadings(),this.refresh()})}else this.dlg==="remove"&&this.act(()=>w.retireMeter(t),()=>{this.dlg="",this.fire("close")})}renderAlerts(){if(!this.alerts.length)return this.listsStale?n`<div class="mut" data-lists-stale>${s("staleList")}</div>`:d;const t=new Date,e=V();return n`<h3 class="sec">${s("openAlerts")}</h3>${this.listsStale?n`<div class="mut" data-lists-stale>${s("staleList")}</div>`:d}
      <div class="list" data-open-alerts>${this.alerts.map(a=>n`<div class="li" data-alert=${a.id}>
        <div class="grow"><div class="t1">${Tt(a.kind)} · ${Ft(a)}</div><div class="t2 wrap">${s("colSince")} <span class="num">${Vs(a.opened_at,t,e)}</span>${a.snoozed_until?n` · ${s("snoozedUntil",{t:Ye(a.snoozed_until,t,e)})}`:d}</div></div>
        ${this.canAck?n`<span class="acts">${a.can_ack?n`<sw-button variant="primary" size="sm" data-ack ?disabled=${this.busy} @click=${()=>this.ack(a)}>${s("ack")}</sw-button>`:d}
          ${a.can_snooze?n`<water-snooze .settings=${this.snooze} ?disabled=${this.busy} @snooze=${i=>this.doSnooze(a,i.detail.minutes)}></water-snooze>`:d}</span>`:d}
      </div>`)}</div>`}renderReadings(){return this.canManage?n`<div class="row"><h3 class="sec">${s("readings")}</h3><span class="sp"></span><sw-button size="sm" data-reading @click=${()=>this.openDlg("reading")}>${s("manualReading")}</sw-button></div>
      ${this.readings.length?n`<div class="list" data-readings>${this.readings.slice(0,5).map(t=>n`<div class="li"><div class="grow"><div class="t1"><span class="num">${K(t.litres)}</span> ${s("m3")}</div>
            <div class="t2">${$t(t.read_at,V())} · ${t.voided_at?s("readingVoided"):t.effect_reason==="replacement_final"||t.effect_reason==="replacement_kept"?s("effFinal"):t.effect==="allocation"?s("effAllocation"):s("effRecorded")}${t.note?` · ${t.note}`:""}</div></div>
            ${t.voided_at?d:n`<sw-button variant="ghost" size="sm" data-undo-reading ?disabled=${this.busy} @click=${()=>void this.act(()=>w.undoManual(this.meterId,t.id),()=>{this.loadReadings(),this.refresh()})}>${s("readingUndo")}</sw-button>`}</div>`)}</div>`:n`<div class="mut">${s("noReadings")}</div>`}`:d}renderBody(t){const e=zt(t.id,this.alerts),a=Xt(t),i=this.rules?`${this.rules.night_from}-${this.rules.night_to}`:"",r=t.rules&&Object.keys(t.rules).length>0;return n`<div class="body" data-meter-card=${t.id}>
      <div class="row">${is(t,e)}</div>
      ${this.notice?n`<div class="notice" role="status">${this.notice}</div>`:d}
      <dl class="kv">
        <dt>${s("fArea")}</dt><dd>${t.area_name??"-"}${t.floor_name?` · ${t.floor_name}`:""}</dd>
        <dt>${s("fReading")}</dt><dd><span class="num">${K(t.value_l)}</span> <span class="mut">${s("m3")}</span></dd>
        <dt>${s("fLast")}</dt><dd><span class="num">${$t(t.last_report_at,V())}</span></dd>
        <dt>${s("fUnit")}</dt><dd>${s("fUnitValue")}</dd>
        <dt>${s("fKind")}</dt><dd>${Rt(t.kind)}</dd>
        <dt>${s("fNight")}</dt><dd>${a?s("fNightOff"):this.night===null||this.night===void 0?"-":n`<span class="num ${e==="leak"?"bad":""}">${At(this.night)}</span> ${s("lph")}`}</dd>
        <dt>${s("fRules")}</dt><dd data-meter-rules>${this.rules?r?s("fRulesOwn",{w:i}):s("fRulesDefault",{w:i}):s("fRulesUnknown")}</dd>
      </dl>
      <div class="row"><h3 class="sec">${s("usage")}</h3><span class="sp"></span>
        ${this.rangeSeg(s("range"),o=>s(Ae[o]))}</div>
      ${this.chartError?n`<div class="alert err" role="alert">${s("chartError")}</div>`:rs(this.bars,s("chartAria",{r:s(Ae[this.range])}),this.range==="hours"?o=>String(Math.round(o)):o=>o.toFixed(o<10?2:1))}
      ${this.range==="hours"?n`<div class="mut" data-night-note>${this.rules?s("nightNote",{w:i}):s("nightNoteNoWindow")}</div>`:d}
      ${this.renderAlerts()}
      <h3 class="sec">${s("epochs")}</h3>
      <div class="list" data-epochs>${t.epochs.map(o=>n`<div class="li"><div class="grow"><div class="t1">${De[o.reason]?s(De[o.reason]):o.reason} · <span class="num">${q(o.started_at)}</span></div>
        <div class="t2 wrap">${s("epochStart")} <span class="num">${K(o.start_reading_l)}</span>${o.ended_at?n` · ${s("epochUntil")} <span class="num">${q(o.ended_at)}</span>`:""}${o.note?` · ${o.note}`:""}</div></div>${o.ended_at?d:n`<span class="chip c-acc nodot">${s("epochActive")}</span>`}</div>`)}</div>
      ${this.renderReadings()}
      ${this.actionError&&!this.dlg?n`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>`:d}
      ${this.canManage?this.actionsRow({rename:s("rename"),replace:s("replace"),pause:t.status==="paused"?s("resume"):s("pause"),remove:s("remove"),pauseDisabled:this.busy||t.status==="retired",onRename:()=>this.openDlg("rename"),onReplace:()=>this.openDlg("replace"),onPause:()=>void this.act(()=>w.patchMeter(t,{status:t.status==="paused"?"active":"paused"}),()=>void this.load()),onRemove:()=>this.openDlg("remove")}):d}
    </div>`}replaceInput(t){t(),this.replacePv=null,this.replaceOk=!1}replacePreview(){const t=this.replacePv;if(!t)return d;const e=t.final,a=e?e.effect==="allocation"?s("replacePreviewAdd",{v:K(e.added_l),from:$t(e.from,V())}):e.reason==="below_counter"?s("replacePreviewBelow",{v:K(e.last_reading_l)}):s("replacePreviewKept"):s("replacePreviewNone");return n`<div class="alert ${t.needs_confirm?"warn":"info"} wide" role="status" data-replace-preview=${t.needs_confirm?"confirm":"ok"}>
      <div>
        <div data-replace-preview-main>${a}</div>
        ${e?.typical_daily_l!=null?n`<div class="mut" data-replace-typical>${s("replaceTypical",{v:K(e.typical_daily_l),e:K(e.expected_l)})}</div>`:d}
        ${t.warnings.map(i=>n`<div data-replace-warning=${i.code}><b>${i.code==="outlier"?s("replaceOutlier"):s("replaceResetSeen",{at:$t(i.at,V())})}</b></div>`)}
        ${t.needs_confirm?n`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${s("replaceConfirm")} @change=${i=>{this.replaceOk=us(i),this.actionError=""}}></sw-checkbox>`:d}
        ${e?.effect==="allocation"?n`<div class="mut" data-replace-undo>${s("replaceUndoNote",{h:t.undo_window_hours})}</div>`:d}
      </div>
    </div>`}field(t,e,a,i,r={}){return n`<sw-field class="fld ${r.wide?"wide":""}" label=${e} unit=${r.suffix??""}><input id=${t} type=${r.type??"text"} inputmode=${r.type?"text":"decimal"} .value=${a} @input=${o=>i(o.target.value)} /></sw-field>`}renderDialogs(){const t=this.actionError&&this.dlg?n`<div class="alert err wide" role="alert">${this.actionError}</div>`:d,e=(a,i=!1)=>n`<sw-button slot="footer" variant=${i?"danger":"primary"} data-dialog-save ?disabled=${this.busy} @click=${()=>this.save()}>${a}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${s("cancel")}</sw-button>`;return n`
      <sw-dialog ?open=${this.dlg==="remove"} heading=${s("removeTitle")} data-meter-remove-dialog @close=${()=>this.dlg=""}>
        <div>${s("removeBody")}</div>${t}${e(s("remove"),!0)}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="rename"} heading=${s("renameTitle")} data-meter-rename-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wrn",s("meterName"),this.f1,a=>this.f1=a,{type:"text",wide:!0})}
          <sw-field class="fld wide" label=${s("meterKind")}><select id="wkd" @change=${a=>this.kind=a.target.value}>${as.map(a=>n`<option value=${a} ?selected=${a===this.kind}>${Rt(a)}</option>`)}</select></sw-field>${t}</div>
        ${e(s("save"))}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="replace"} heading=${s("replace")} data-meter-replace-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wfr",s("replaceFinal"),this.f1,a=>this.replaceInput(()=>this.f1=a),{suffix:s("m3")})}${this.field("wsr",s("replaceStart"),this.f2,a=>this.replaceInput(()=>this.f2=a),{suffix:s("m3")})}
          ${this.field("wnt",s("replaceNote"),this.f3,a=>this.f3=a,{type:"text",wide:!0})}${this.replacePreview()}${t}</div>
        <sw-button slot="footer" variant="primary" data-dialog-save ?disabled=${this.busy||!!this.replacePv?.needs_confirm&&!this.replaceOk} @click=${()=>this.save()}>${this.replacePv?s("replaceGo"):s("replaceCheck")}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${s("cancel")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="reading"} heading=${s("manualReading")} data-meter-reading-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wra",s("readingAt"),this.f1,a=>this.f1=a,{type:"datetime-local",wide:!0})}
          ${this.field("wrv",s("readingValue"),this.f2,a=>this.f2=a)}
          <sw-field class="fld" label=${s("fUnit")}><select id="wru" @change=${a=>this.unit=a.target.value}><option value="m3" ?selected=${this.unit==="m3"}>${s("m3")}</option><option value="L" ?selected=${this.unit==="L"}>${s("litre")}</option></select></sw-field>
          ${this.field("wrn2",s("readingNote"),this.f3,a=>this.f3=a,{type:"text",wide:!0})}${t}</div>
        ${e(s("save"))}
      </sw-dialog>`}};O.styles=[lt,ks];I([M({type:Boolean})],O.prototype,"canAck",2);I([M({attribute:!1})],O.prototype,"rules",2);I([M({attribute:!1})],O.prototype,"snooze",2);I([M({attribute:!1})],O.prototype,"night",2);I([c()],O.prototype,"bars",2);I([c()],O.prototype,"alerts",2);I([c()],O.prototype,"readings",2);I([c()],O.prototype,"f1",2);I([c()],O.prototype,"f2",2);I([c()],O.prototype,"f3",2);I([c()],O.prototype,"replacePv",2);I([c()],O.prototype,"replaceOk",2);I([c()],O.prototype,"listsStale",2);I([c()],O.prototype,"unit",2);I([c()],O.prototype,"kind",2);O=I([st("water-meter-card")],O);var _a=Object.defineProperty,ka=Object.getOwnPropertyDescriptor,G=(t,e,a,i)=>{for(var r=i>1?void 0:i?ka(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&_a(e,a,r),r};const xa=6e4,Ot=t=>String(t).padStart(2,"0"),vt=t=>{if(!t)return"-";const e=new Date(t);return`${Ot(e.getDate())}.${Ot(e.getMonth()+1)} ${Ot(e.getHours())}:${Ot(e.getMinutes())}`},Sa=t=>/^[=+\-@\t\r]/.test(t)?`'${t}`:t,Ca=t=>`"${Sa(t).replace(/"/g,'""')}"`;let L=class extends rt{constructor(){super(...arguments),this.bubbleSkin=new pt(this),this.segments=[],this.params=new URLSearchParams,this.items=[],this.summary=null,this.rules=null,this.snooze=null,this.phase="loading",this.error="",this.actionError="",this.stale=!1,this.toaster=new le(this,{ms:4e3}),this.filter="open",this.busy=!1,this.access=et(),this.poller=new hs(this)}get notice(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stop=nt(t=>this.access=t),this.load(!0),this.poller.every("rows",xa,()=>this.load(!1)),Pt().then(t=>{t&&(this.rules=t.rules,this.snooze=t.snooze)})}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}async load(t){t&&(this.phase="loading");try{const e=await w.events("all");this.items=e.items,this.summary=e.summary,this.phase="ready",this.stale=!1}catch(e){t||this.phase!=="ready"?(this.error=N(e),this.phase="error"):this.stale=!0}}flash(t){this.toaster.show(t)}async act(t,e){if(!this.busy){this.busy=!0,this.actionError="";try{const a=await t();this.flash(typeof e=="string"?e:e(a)),await this.load(!1)}catch(a){this.actionError=N(a)}finally{this.busy=!1}}}snoozeEv(t,e){const a=this.snooze&&e!==null?e:void 0;this.act(()=>w.snooze(t.id,a),i=>es(i,a,new Date,V()))}openMeter(t){if(t.closed_at)return;const e={};this.params.forEach((a,i)=>e[i]=a),g("/infra/water/alerts",{...e,meter:t.meter_id})}onKey(t,e){(t.key==="Enter"||t.key===" ")&&t.target===t.currentTarget&&(t.preventDefault(),this.openMeter(e))}closeMeter(){const t={};this.params.forEach((e,a)=>a!=="meter"&&(t[a]=e)),g("/infra/water/alerts",t)}exportCsv(t){const e=ue()==="he",a=[s("colMeter"),s("colArea"),s("colKind"),s("colSince"),e?"עד":"Until",s("colValue"),s("colState")],i=u=>u.closed_at?s("asClosed"):u.snoozed_until?s("snoozedUntil",{t:vt(u.snoozed_until)}):u.ack_at?s("asAcked",{who:u.ack_by_display??""}):s("asOpen"),r=[a,...t.map(u=>[u.meter_name,[u.area_name,u.floor_name].filter(Boolean).join(" · "),Tt(u.kind),vt(u.opened_at),u.closed_at?vt(u.closed_at):"",Ft(u),i(u)])],o=new Blob(["\uFEFF"+r.map(u=>u.map(Ca).join(",")).join(`\r
`)],{type:"text/csv;charset=utf-8"}),l=document.createElement("a");l.href=URL.createObjectURL(o),l.download=`water-alerts-${new Date().toISOString().slice(0,10)}.csv`,l.click(),window.setTimeout(()=>URL.revokeObjectURL(l.href),1e3),this.flash(s("csvDone"))}tableColumns(){return[{key:"meter",label:s("colMeter"),render:t=>n`<b>${t.meter_name}</b>`},{key:"area",label:s("colArea"),render:t=>n`${t.area_name??"-"}<span class="mut hb-tablet">${t.floor_name?` · ${t.floor_name}`:""}</span>`},{key:"kind",label:s("colKind"),render:t=>Tt(t.kind)},{key:"since",label:s("colSince"),render:t=>n`<span class="num">${vt(t.opened_at)}</span>${t.closed_at?n`<span class="mut"> - <span class="num">${vt(t.closed_at)}</span></span>`:d}`},{key:"value",label:s("colValue"),align:"end",render:t=>Ft(t)},{key:"state",label:s("colState"),kind:"status",render:t=>Pe(t)},{key:"act",label:"",kind:"actions",render:t=>this.actionKeys(t)}]}actions(t){return t.closed_at||!this.access.ack?d:n`<span class="acts">${this.actionKeys(t)}</span>`}actionKeys(t){return t.closed_at||!this.access.ack?d:n`${t.can_ack?n`<sw-button variant="primary" size="sm" data-ack ?disabled=${this.busy} @click=${e=>{e.stopPropagation(),this.act(()=>w.ack(t.id),s("acked"))}}>${s("ack")}</sw-button>`:d}
      ${t.can_snooze?n`<water-snooze .settings=${this.snooze} ?disabled=${this.busy} @snooze=${e=>this.snoozeEv(t,e.detail.minutes)}></water-snooze>`:d}`}render(){if(!this.access.view)return n`<sw-state-panel state="forbidden" data-water="alerts" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<div data-water="alerts" data-state="loading" aria-busy="true"><div class="card">${Array.from({length:7},()=>n`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div></div>`;if(this.phase==="error")return n`<div data-water="alerts" data-state="error"><sw-state-panel state="error" heading=${s("loadAlertsError")} hint=${this.error} actionLabel=${s("retry")} @action=${()=>void this.load(!0)}></sw-state-panel></div>`;const t=Date.now()-7*864e5,e=this.items.filter(m=>m.closed_at&&Date.parse(m.closed_at)>=t).length,a=this.filter==="all"?this.items:this.items.filter(m=>!m.closed_at),i=this.summary,r=this.rules,o=de(r?{rules:r}:null,this.access.night),l=this.params.get("meter")??"",u=n`<div class="row head">
      <sw-segmented label=${s("filter")} data-alert-filter value=${this.filter} @change=${m=>this.filter=m.detail.value}
        .options=${[{value:"open",label:s("fOpen"),attrs:{"data-f":"open"}},{value:"all",label:s("fAll"),attrs:{"data-f":"all"}}]}></sw-segmented>
      <span class="sp"></span>
      <sw-button icon="download" data-csv ?disabled=${!a.length} @click=${()=>this.exportCsv(a)}>${s("csv")}</sw-button>
      ${this.access.manage||this.access.configure?n`<sw-button data-leak-rules @click=${()=>g("/infra/water/settings",{set:"alerts"})}>${s("leakRules")}</sw-button>`:d}
    </div>`,h=n`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${s("tOpen")}</div><div class="v ${i?.open?"alarm":""}"><span class="num" data-t-open>${i?.open??0}</span></div></div>
      <div class="tile"><div class="k">${s("tClosedWeek")}</div><div class="v"><span class="num" data-t-closed>${e}</span></div></div>
      <div class="tile"><div class="k">${s("tSnoozed")}</div><div class="v"><span class="num" data-t-snz>${i?.snoozed??0}</span></div></div>
      <div class="tile"><div class="k">${s("tRule")}</div><div class="v"><span class="num nw" data-t-rule>${o?`${o.night_from}-${o.night_to}`:"-"}</span>${r?n`<span class="u">${s("ruleValue",{lph:r.night_min_lph,dur:ns(r.night_min_intervals*15)})}</span>`:d}</div></div>
    </div>`,y=a.length?n`<sw-table class="t card flush desk-only fitbox" data-alerts-table .columns=${this.tableColumns()} .rows=${a}
          .rowAttrs=${m=>({"data-alert":String(m.id),"data-closed":!!m.closed_at})}
          .rowFocusable=${m=>!m.closed_at}
          @row-select=${m=>this.openMeter(m.detail.row)}></sw-table>
        <div class="list phone-only" style="flex-direction:column" data-alerts-rows>${a.map(m=>n`<div class="li ${m.closed_at?"dis":"pick"}" role=${m.closed_at?d:"button"} tabindex=${m.closed_at?d:0} data-alert=${m.id} @click=${()=>this.openMeter(m)} @keydown=${B=>this.onKey(B,m)}>
          <div class="grow"><div class="t1">${m.meter_name} · ${Tt(m.kind)}</div><div class="t2 wrap">${m.area_name??""} · ${s("colSince")} <span class="num">${vt(m.opened_at)}</span> · ${Ft(m)}</div></div>${Pe(m)}${this.actions(m)}</div>`)}</div>`:n`<sw-state-panel icon="check" state="empty" heading=${s("emptyAlerts")} data-no-alerts></sw-state-panel>`;return n`<div class="page fit" data-water="alerts" data-state=${a.length?"ready":"empty"}>
      ${u}
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:d}
      ${this.actionError?n`<div class="alert err" role="alert">${this.actionError}</div>`:d}
      ${this.stale?n`<div class="mut" role="status" data-alerts-stale>${s("staleList")}</div>`:d}
      ${h}${y}
      ${l?n`<water-meter-card .meterId=${l} ?canManage=${this.access.manage} ?canAck=${this.access.ack} .rules=${o} .snooze=${this.snooze} @close=${()=>this.closeMeter()} @changed=${()=>void this.load(!1)}></water-meter-card>`:d}
    </div>`}};L.styles=[lt,ot];G([M({attribute:!1})],L.prototype,"segments",2);G([M({attribute:!1})],L.prototype,"params",2);G([c()],L.prototype,"items",2);G([c()],L.prototype,"summary",2);G([c()],L.prototype,"rules",2);G([c()],L.prototype,"snooze",2);G([c()],L.prototype,"phase",2);G([c()],L.prototype,"error",2);G([c()],L.prototype,"actionError",2);G([c()],L.prototype,"stale",2);G([c()],L.prototype,"filter",2);G([c()],L.prototype,"busy",2);G([c()],L.prototype,"access",2);L=G([st("water-alerts-page")],L);var za=Object.defineProperty,Pa=Object.getOwnPropertyDescriptor,R=(t,e,a,i)=>{for(var r=i>1?void 0:i?Pa(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&za(e,a,r),r};const _t="/infra/water/bills",Aa=["draft","issued","sent","paid","void"],kt=t=>`${q(t.from)} - ${q(t.to)}`,Ne=()=>oe(),Da=t=>`"${(/^[=+\-@\t\r]/.test(t)?`'${t}`:t).replace(/"/g,'""')}"`,Ee=(t=6)=>n`<div class="card" aria-busy="true">${Array.from({length:t},()=>n`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div>`,Me={email:"howEmail",hand:"howHand",other:"howOther"},Na={recalculate:"aRecalc",issue:"aIssue",sent:"aSent",paid:"aPaid",correct:"aCorrect",void:"aVoid",delete:"aDelete"},Oe={created:"evCreated",draft:"evCreated",recalculated:"evRecalculated",recalculate:"evRecalculated",issued:"evIssued",issue:"evIssued",auto_issue:"evIssued",auto_draft:"evCreated",sent:"evSent",paid:"evPaid",voided:"evVoided",void:"evVoided",corrected:"evCorrected",correct:"evCorrected",deleted:"evDeleted"};let A=class extends rt{constructor(){super(...arguments),this.bubbleSkin=new pt(this),this.segments=[],this.params=new URLSearchParams,this.access=et(),this.st="loading",this.all=[],this.sums={open:"0.00",paid:"0.00"},this.filter="",this.q="",this.bill=null,this.billSt="loading",this.events=[],this.dlg="",this.reason="",this.how="email",this.ref="",this.busy=!1,this.error="",this.shown=null}connectedCallback(){super.connectedCallback(),this.stop=nt(t=>this.access=t)}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}willUpdate(t){if(!t.has("segments"))return;const e=this.segments[0]??"";e!==this.shown&&(this.shown=e,this.dlg="",this.error="",e?this.loadBill(e):this.loadList())}async loadList(){this.st="loading";try{const t=await v.listBills();this.all=t.items,this.sums=t.sums,this.st="ready"}catch{this.st="error"}}async loadBill(t){this.billSt="loading";try{this.bill=await v.bill(t),this.billSt="ready",this.loadEvents(t)}catch(e){this.error=N(e),this.billSt="error"}}async loadEvents(t){try{this.events=(await v.billEvents(t)).items}catch{this.events=[]}}open(t){this.dlg=t,this.error="",this.reason="",this.ref="",this.how="email"}async act(t){if(!(this.busy||!this.bill)){this.busy=!0,this.error="";try{const e=await t();if(this.dlg="",e){if(e.id!==this.bill.id){g(`${_t}/${e.id}`);return}this.bill=e,this.loadEvents(e.id)}}catch(e){this.error=N(e)}finally{this.busy=!1}}}exportCsv(t){const e=[s("colNumber"),s("colCustomer"),s("colAccount"),s("colPeriod"),s("colM3"),s("colTotal"),s("colDue"),s("colState")],a=t.map(o=>[o.number??"",o.customer.name??"",o.account_name,kt(o.period),o.m3??"",o.total??"",o.due_date??"",wt[o.state].label]),i=new Blob(["\uFEFF"+[e,...a].map(o=>o.map(Da).join(",")).join(`\r
`)],{type:"text/csv;charset=utf-8"}),r=document.createElement("a");r.href=URL.createObjectURL(i),r.download=`water-bills-${Ne()}.csv`,r.click(),window.setTimeout(()=>URL.revokeObjectURL(r.href),1e3)}renderList(){if(this.st==="loading")return n`<div class="page" data-water="bills" data-state="loading">${Ee(7)}</div>`;if(this.st==="error")return n`<div class="page" data-water="bills" data-state="error"><sw-state-panel state="error" heading=${s("loadBillsError")} actionLabel=${s("retry")} @action=${()=>void this.loadList()}></sw-state-panel></div>`;if(!this.all.length)return n`<div class="page" data-water="bills" data-state="empty"><sw-state-panel icon="list" state="empty" heading=${s("emptyBills")}><sw-button variant="primary" @click=${()=>g("/infra/water/accounts")}>${s("toAccounts")}</sw-button></sw-state-panel></div>`;const t=o=>this.all.filter(l=>l.state===o).length,e=this.q.trim(),a=this.all.filter(o=>(!this.filter||o.state===this.filter)&&(!e||(o.number??"").includes(e)||(o.customer.name??"").includes(e)||o.account_name.includes(e))),i=Ne(),r=this.all.filter(o=>na(o,i)).length;return n`<div class="page" data-water="bills" data-state=${a.length?"ready":"filtered-empty"}>
      <div class="row head">
        <sw-segmented label=${s("stateFilter")} data-bill-filter value=${this.filter} @change=${o=>this.filter=o.detail.value}
          .options=${[{value:"",label:s("fAll"),count:String(this.all.length),attrs:{"data-filter":""}},...Aa.map(o=>({value:o,label:wt[o].label,count:String(t(o)),attrs:{"data-filter":o}}))]}></sw-segmented>
        <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-bill-search placeholder=${s("billSearch")} aria-label=${s("billSearch")} .value=${this.q} @input=${o=>this.q=o.target.value} /></label>
        <span class="sp"></span>
        <sw-button icon="download" data-csv ?disabled=${!a.length} @click=${()=>this.exportCsv(a)}>${s("csv")}</sw-button>
      </div>
      <div class="tiles" data-tiles>
        <div class="tile"><div class="k">${s("tBillDrafts")}</div><div class="v"><span class="num" data-bt="draft">${t("draft")}</span></div></div>
        <div class="tile"><div class="k">${s("tOpenAmount")}</div><div class="v"><span class="num" data-bt="open">${x(this.sums.open).replace(" ₪","")}</span><span class="u">₪</span></div></div>
        <div class="tile"><div class="k">${s("tPaid")}</div><div class="v"><span class="num" data-bt="paid">${x(this.sums.paid).replace(" ₪","")}</span><span class="u">₪</span></div></div>
        <div class="tile"><div class="k">${s("tLate")}</div><div class="v ${r?"alarm":""}"><span class="num" data-bt="late">${r}</span></div></div>
      </div>
      ${a.length?he(a,!1):n`<sw-state-panel icon="search" state="empty" compact heading=${s("noBillsFound")}></sw-state-panel>`}
    </div>`}paper(t){const e=t.snapshot,a=ea(e.lines??[]),i=(o,l)=>n`<tr data-line=${o.component}><td>${l}${(e.lines??[]).filter(u=>u.component===o.component).length>1?n` <span class="mut num">${kt(o)}</span>`:d}</td>
      <td class="n"><span class="num">${_(o.m3)}</span> ${s("m3")}</td><td class="n"><span class="num">${x(o.unit_price_ex_vat)}</span></td><td class="n"><span class="num">${x(o.amount_ex_vat)}</span></td></tr>`,r=[...new Set((e.lines??[]).map(o=>o.vat_rate_percent))];return n`<div class="paper" data-bill-paper>
      <div class="row" style="align-items:flex-start"><div><b class="h3">${e.business?.name??""}</b>${e.business?.registration_no?n`<div class="mut num">${e.business.registration_no}</div>`:d}${e.business?.address?n`<div class="mut">${e.business.address}</div>`:d}</div>
        <span class="sp"></span><div style="text-align:end"><b>${e.doc?.title_he??s("billDraft")}</b>${e.doc?.subtitle_he?n`<div class="mut">${e.doc.subtitle_he}</div>`:d}<div class="num">${t.number??s("tBillDrafts")}</div></div></div>
      <dl class="kv">
        <dt>${s("colCustomer")}</dt><dd>${e.customer?.name??""} · <span class="num">${e.customer?.customer_number??""}</span>${e.customer?.address?` · ${e.customer.address}`:""}</dd>
        <dt>${s("colAccount")}</dt><dd>${e.account?.name??t.account_name}</dd>
        <dt>${s("pPeriod")}</dt><dd class="num">${kt(t.period)}</dd>
        <dt>${s("pFormula")}</dt><dd>${e.account?.formula?.sentence_he??""}</dd>
        ${t.issue_date?n`<dt>${s("pIssued")}</dt><dd class="num">${q(t.issue_date)}</dd>`:d}
        <dt>${s("pDue")}</dt><dd class="num">${q(t.due_date??e.bill?.expected_due_date??null)}</dd>
      </dl>
      <table><thead><tr><th>${s("pItem")}</th><th class="n">${s("pQty")}</th><th class="n">${s("pPrice")}</th><th class="n">${s("pAmount")}</th></tr></thead>
        <tbody>${a.water.map(o=>i(o,s("pWater")))}${a.sewage.map(o=>i(o,s("pSewage")))}</tbody>
        <tfoot>
          <tr><td colspan="3">${s("pSubtotal")}</td><td class="n"><span class="num" data-subtotal>${x(e.totals?.amount_ex_vat)}</span></td></tr>
          <tr><td colspan="3">${s("pVat",{p:r.join(" / ")})}</td><td class="n"><span class="num" data-vat>${x(e.totals?.vat_amount)}</span></td></tr>
          <tr class="tot"><td colspan="3">${s("pTotal")}</td><td class="n"><span class="num" data-total>${x(e.totals?.total)}</span></td></tr>
        </tfoot></table>
      ${(e.notes??[]).map(o=>n`<div class="mut">${o.text_he}</div>`)}
    </div>`}renderBill(){const t=this.segments[0],e=n`<a class="btn ghost sm" href=${`#${_t}`} data-back><sw-icon name="chevronBack" size="13"></sw-icon>${s("bills")}</a>`;if(this.billSt==="loading"&&this.bill?.id!==t)return n`<div class="page" data-water="bill" data-state="loading">${Ee(5)}</div>`;if(this.billSt==="error"||!this.bill)return n`<div class="page" data-water="bill" data-state="error"><div class="backrow">${e}</div><sw-state-panel state="error" heading=${s("loadBillError")} hint=${this.error} actionLabel=${s("retry")} @action=${()=>void this.loadBill(t)}></sw-state-panel></div>`;const a=this.bill,i=["issue","sent","paid","recalculate","correct","void","delete"],r=[...a.actions].sort((u,h)=>i.indexOf(u)-i.indexOf(h)),o=u=>{const h=u==="void"||u==="delete",y=u==="issue"||u==="paid",m=()=>u==="recalculate"?void this.act(()=>v.recalculate(a)):this.open(u);return n`<sw-button variant=${h?"danger":y?"primary":"secondary"} data-act=${u} ?disabled=${this.busy} @click=${m}>${s(Na[u]??"aIssue")}</sw-button>`},l=n`<div class="col">
      <div class="card"><div class="hd"><b>${s("details")}</b></div><dl class="kv" data-bill-details>
        <dt>${s("colAccount")}</dt><dd><a class="lnk" href=${`#/infra/water/accounts/${a.account_id}`}>${a.account_name}</a></dd><dt>${s("colCustomer")}</dt><dd>${a.customer.name??"-"}</dd>
        <dt>${s("pPeriod")}</dt><dd class="num">${kt(a.period)}</dd><dt>${s("colM3")}</dt><dd class="num">${_(a.m3)}</dd>
        ${a.sent?n`<dt>${s("sentOn")}</dt><dd><span class="num">${q(a.sent.at)}</span> · ${s(Me[a.sent.how]??"howOther")}</dd>`:d}
        ${a.paid?n`<dt>${s("paidOn")}</dt><dd><span class="num">${q(a.paid.at)}</span>${a.paid.reference?n` · <span class="num">${a.paid.reference}</span>`:d}</dd>`:d}
        <dt>${s("source")}</dt><dd>${a.origin==="auto"?s("originAuto"):s("originManual")}</dd></dl></div>
      <div class="card"><div class="hd"><b>${s("log")}</b></div><div class="list" data-bill-log>${this.events.map(u=>n`<div class="row" style="align-items:flex-start;flex-wrap:nowrap"><span class="num mut" style="min-inline-size:112px">${Ss(u.at)}</span><span>${Oe[u.action]?s(Oe[u.action]):u.action}${u.actor.display_name?` · ${u.actor.display_name}`:""}</span></div>`)}</div></div>
    </div>`;return n`<div class="page" data-water="bill" data-state="ready" data-bill-state=${a.state} data-bill-id=${a.id}>
      <div class="backrow">${e}<b class="h3 num" data-bill-number>${a.number?s("billNo",{no:a.number}):s("billDraft")}</b>${qt(a)}
        ${a.replaces_bill_id&&a.snapshot.bill?.replaces?n`<span class="mut">${s("replaces",{no:""})}<a class="lnk num" href=${`#${_t}/${a.replaces_bill_id}`}>${a.snapshot.bill.replaces.number??""}</a></span>`:d}
        ${a.replaced_by_bill_id?n`<a class="lnk mut" href=${`#${_t}/${a.replaced_by_bill_id}`}>${s("replacedBy")}</a>`:d}
        <span class="sp"></span>${r.map(o)}
        <button type="button" class="btn" disabled title=${s("pdfLater")} aria-describedby="wpdf" data-pdf><sw-icon name="download" size="15"></sw-icon>${s("pdf")}</button></div>
      <div class="mut" id="wpdf" data-pdf-reason>${s("pdfLater")}</div>
      ${a.state==="void"&&a.void?n`<div class="alert err" role="alert"><span class="x" aria-hidden="true">!</span><div><b>${wt.void.label}:</b> ${a.void.reason}</div></div>`:d}
      ${this.error&&!this.dlg?n`<div class="alert err" role="alert">${this.error}</div>`:d}
      <div class="cols side"><div style="min-inline-size:0">${this.paper(a)}</div>${l}</div>
      ${this.dialogs(a)}
    </div>`}dialogs(t){const e=this.error&&this.dlg?n`<div class="alert err" role="alert">${this.error}</div>`:d,a=n`<sw-button slot="actions" @click=${()=>this.dlg=""}>${s("cancel")}</sw-button>`,i=!this.reason.trim();return n`
      <elec-dialog heading=${s("dIssueTitle")} ?open=${this.dlg==="issue"} data-dialog="issue" @close=${()=>this.dlg=""}>
        <div>${s("dIssueBody")}</div><dl class="kv"><dt>${s("colAccount")}</dt><dd>${t.account_name}</dd><dt>${s("pPeriod")}</dt><dd class="num">${kt(t.period)}</dd><dt>${s("pTotal")}</dt><dd class="num">${x(t.total)}</dd></dl>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(()=>v.issue(t))}>${s("aIssue")}</sw-button>${a}
      </elec-dialog>
      <elec-dialog heading=${s("dVoidTitle")} ?open=${this.dlg==="void"} data-dialog="void" @close=${()=>this.dlg=""}>
        <div>${s("dVoidBody")}</div>
        <div class="fld"><label for="wvr">${s("dVoidReason")}</label><textarea id="wvr" data-reason aria-required="true" .value=${this.reason} @input=${r=>this.reason=r.target.value}></textarea></div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy||i} @click=${()=>void this.act(()=>v.void(t,this.reason.trim()))}>${s("aVoid")}</sw-button>${a}
      </elec-dialog>
      <elec-dialog heading=${s("dCorrectTitle")} ?open=${this.dlg==="correct"} data-dialog="correct" @close=${()=>this.dlg=""}>
        <div>${s("dCorrectBody")}</div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(()=>v.correct(t))}>${s("dCorrectGo")}</sw-button>${a}
      </elec-dialog>
      <elec-dialog heading=${s("dSentTitle")} ?open=${this.dlg==="sent"} data-dialog="sent" @close=${()=>this.dlg=""}>
        <div class="fld"><span class="lbl">${s("dSentHow")}</span><sw-segmented label=${s("dSentHow")} value=${this.how} @change=${r=>this.how=r.detail.value}
        .options=${["email","hand","other"].map(r=>({value:r,label:s(Me[r]),attrs:{"data-how":r}}))}></sw-segmented></div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(()=>v.markSent(t,this.how))}>${s("save")}</sw-button>${a}
      </elec-dialog>
      <elec-dialog heading=${s("dPaidTitle")} ?open=${this.dlg==="paid"} data-dialog="paid" @close=${()=>this.dlg=""}>
        <div class="fld"><label for="wpr">${s("dPaidRef")}</label><input id="wpr" class="ltr" data-reference placeholder=${s("optional")} .value=${this.ref} @input=${r=>this.ref=r.target.value} /></div>${e}
        <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(()=>v.markPaid(t,this.ref.trim()))}>${s("save")}</sw-button>${a}
      </elec-dialog>
      <elec-dialog heading=${s("dDeleteTitle")} ?open=${this.dlg==="delete"} data-dialog="delete" @close=${()=>this.dlg=""}>
        <div>${s("dDeleteBody")}</div>${e}
        <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.act(async()=>{await v.deleteDraft(t),g(_t)})}>${s("aDelete")}</sw-button>${a}
      </elec-dialog>`}render(){return this.access.bills?this.segments[0]?this.renderBill():this.renderList():n`<sw-state-panel state="forbidden" data-water="bills" data-state="forbidden"></sw-state-panel>`}};A.styles=[lt,ot];R([M({attribute:!1})],A.prototype,"segments",2);R([M({attribute:!1})],A.prototype,"params",2);R([c()],A.prototype,"access",2);R([c()],A.prototype,"st",2);R([c()],A.prototype,"all",2);R([c()],A.prototype,"sums",2);R([c()],A.prototype,"filter",2);R([c()],A.prototype,"q",2);R([c()],A.prototype,"bill",2);R([c()],A.prototype,"billSt",2);R([c()],A.prototype,"events",2);R([c()],A.prototype,"dlg",2);R([c()],A.prototype,"reason",2);R([c()],A.prototype,"how",2);R([c()],A.prototype,"ref",2);R([c()],A.prototype,"busy",2);R([c()],A.prototype,"error",2);A=R([st("water-bills-page")],A);var Ea=Object.defineProperty,Ma=Object.getOwnPropertyDescriptor,Y=(t,e,a,i)=>{for(var r=i>1?void 0:i?Ma(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&Ea(e,a,r),r};const ct="/infra/water/customers",Re=(t=6)=>n`<div class="card" aria-busy="true">${Array.from({length:t},()=>n`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div>`,Oa=()=>[{key:"no",label:s("colCustNo"),render:t=>n`<span class="num">${t.customer_number}</span>`},{key:"name",label:s("colName"),render:t=>n`<a class="t1" href=${`#${ct}/${t.id}`} @click=${e=>e.stopPropagation()}>${t.name}</a>`},{key:"address",label:s("colAddress"),render:t=>t.address??""},{key:"phone",label:s("colPhone"),render:t=>n`<span class="num">${t.phone??""}</span>`},{key:"email",label:s("colEmail"),render:t=>n`<span class="num">${t.email??""}</span>`},{key:"accounts",label:s("colAccounts"),kind:"num",render:t=>String(t.account_count)},{key:"balance",label:s("colBalance"),kind:"num",render:t=>t.open_balance!==void 0?x(t.open_balance):""}];let F=class extends rt{constructor(){super(...arguments),this.bubbleSkin=new pt(this),this.segments=[],this.params=new URLSearchParams,this.access=et(),this.st="loading",this.list=[],this.q="",this.card=null,this.cardSt="loading",this.form=$e(),this.errs={},this.busy=!1,this.error="",this.confirmDel=!1,this.shown=null}connectedCallback(){super.connectedCallback(),this.stop=nt(t=>this.access=t),this.access.bills&&this.loadList()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}willUpdate(t){if(!t.has("segments"))return;const e=this.segments[0]??"";e!==this.shown&&(this.shown=e,this.error="",this.errs={},this.confirmDel=!1,e?e==="new"?(this.card=null,this.cardSt="ready",this.form=$e(),v.nextCustomerNumber().then(a=>this.form={...this.form,customer_number:a.customer_number}).catch(()=>{})):this.loadCard(e):this.card=null)}async loadList(){this.st="loading";try{this.list=(await v.listCustomers()).items,this.st="ready"}catch{this.st="error"}}async loadCard(t){this.cardSt="loading";try{const e=await v.customer(t);this.card=e,this.form=Cs(e),this.cardSt="ready"}catch{this.cardSt="error"}}validate(){const t={name:s("errName"),email:s("errEmail"),customer_number:s("errCustNo")},e={};for(const a of zs(this.form,{numberRequired:!1}))e[a]=t[a];return this.errs=e,!Object.keys(e).length}async save(){if(!(this.busy||!this.validate())){this.busy=!0,this.error="";try{const t=ge(this.form);if(this.card)this.card=await v.updateCustomer(this.card.id,{...ge(this.form,this.card),base_revision:this.card.revision}),await this.loadList();else{const e=await v.createCustomer({...t,customer_number:t.customer_number||void 0});await this.loadList(),g(`${ct}/${e.id}`)}}catch(t){const e=ps(t);e.length?this.errs=Object.fromEntries(e.map(a=>[a,N(t)])):this.error=N(t)}finally{this.busy=!1}}}async removeRecord(){if(!(!this.card||this.busy)){this.busy=!0;try{await v.deleteCustomer(this.card.id,this.card.revision),this.confirmDel=!1,await this.loadList(),g(ct)}catch(t){this.confirmDel=!1,this.error=t instanceof gt&&t.status===409?N(t)||s("cDeleteRefused"):N(t)}finally{this.busy=!1}}}field(t,e,a={}){return Ps(t,{idPrefix:"wc-",label:s(e),value:this.form[t],error:this.errs[t],readonly:!this.access.manage,wide:a.wide,ltr:a.ltr,area:a.area,onInput:i=>{this.form={...this.form,[t]:i},this.errs[t]&&(this.errs={...this.errs,[t]:""})}})}renderCard(){const t=this.card,e=!!t&&(t.account_count>0||t.energy_account_count>0);return n`<sw-sheet open wide solid .heading=${s(t?"customerCard":"newCustomer")} data-customer-card @close=${()=>g(ct)}>
      <div class="col">
        ${this.cardSt==="loading"?Re(4):this.cardSt==="error"?n`<sw-state-panel state="error" compact heading=${s("loadCustomerError")} actionLabel=${s("retry")} @action=${()=>void this.loadCard(this.segments[0])}></sw-state-panel>`:n`
          <div class="form">${this.field("name","cName",{wide:!0})}${this.field("customer_number","cNumber",{ltr:!0})}${this.field("tax_id","cTaxId",{ltr:!0})}
            ${this.field("address","cAddress",{wide:!0})}${this.field("phone","cPhone",{ltr:!0})}${this.field("email","cEmail",{ltr:!0})}${this.field("notes","cNotes",{wide:!0,area:!0})}</div>
          <div class="mut">${s("cShared")}</div>
          ${t?n`<b class="h3">${s("accounts")}</b>
            <div class="list" data-customer-accounts>${(t.accounts??[]).map(a=>n`<a class="li" href=${`#/infra/water/accounts/${a.id}`}><div class="grow"><div class="t1">${a.name}</div></div>${a.status==="paused"?n`<span class="chip c-mut">${s("accPaused")}</span>`:d}</a>`)}${t.accounts?.length?d:n`<div class="mut">${s("cNoAccounts")}</div>`}</div>
            ${t.bills?.length?n`<b class="h3">${s("cRecentBills")}</b>${he(t.bills.slice(0,4),!0)}`:d}`:d}
          ${this.error?n`<div class="alert err" role="alert" data-customer-error>${this.error}</div>`:d}
          ${this.access.manage?n`<div class="row formacts"><sw-button variant="primary" data-save ?disabled=${this.busy} @click=${()=>void this.save()}>${s("save")}</sw-button><span class="sp"></span>
            ${t?n`<sw-button variant="danger" data-delete title=${e?s("cDeleteRefused"):""} @click=${()=>{e?this.error=s("cDeleteRefused"):this.confirmDel=!0}}>${s("cDelete")}</sw-button>`:d}</div>`:d}`}
        <elec-dialog heading=${s("cDelete")} ?open=${this.confirmDel} data-dialog="delete-customer" @close=${()=>this.confirmDel=!1}>
          <div>${s("cDeleteBody")}</div>
          <sw-button variant="danger" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.removeRecord()}>${s("cDelete")}</sw-button>
          <sw-button slot="actions" @click=${()=>this.confirmDel=!1}>${s("cancel")}</sw-button>
        </elec-dialog>
      </div>
    </sw-sheet>`}render(){if(!this.access.bills)return n`<sw-state-panel state="forbidden" data-water="customers" data-state="forbidden"></sw-state-panel>`;const t=this.q.trim(),e=this.list.filter(r=>As(r,t,[r.address])),a=n`<div class="row head">
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-cust-search placeholder=${s("custSearch")} aria-label=${s("custSearch")} .value=${this.q} @input=${r=>this.q=r.target.value} /></label>
      <span class="sp"></span>
      ${this.access.manage?n`<sw-button variant="primary" icon="plus" data-new-customer @click=${()=>g(`${ct}/new`)}>${s("newCustomer")}</sw-button>`:d}
    </div>`;let i;return this.st==="loading"?i=Re(5):this.st==="error"?i=n`<sw-state-panel state="error" heading=${s("loadCustomersError")} actionLabel=${s("retry")} @action=${()=>void this.loadList()}></sw-state-panel>`:this.list.length?e.length?i=n`<sw-table class="t card flush desk-only" data-cust-table no-focus-rows .columns=${Oa()} .rows=${e}
          .rowAttrs=${r=>({"data-customer-row":String(r.id)})} @row-select=${r=>g(`${ct}/${r.detail.id}`)}></sw-table>
        <div class="list phone-only" style="flex-direction:column" data-cust-rows>${e.map(r=>n`<a class="li" href=${`#${ct}/${r.id}`} data-customer-row=${r.id}>
          <div class="grow"><div class="t1">${r.name} · <span class="num">${r.customer_number}</span></div><div class="t2">${r.address??""}${r.phone?n` · <span class="num">${r.phone}</span>`:d}</div></div>
          <div class="rowend"><div class="t2 num">${r.open_balance!==void 0?x(r.open_balance):""}</div></div></a>`)}</div>`:i=n`<sw-state-panel icon="search" state="empty" compact heading=${s("noCustomers")}></sw-state-panel>`:i=n`<sw-state-panel icon="users" state="empty" heading=${s("emptyCustomers")}></sw-state-panel>`,n`<div class="page" data-water="customers" data-state=${this.st}>${a}${i}${this.segments[0]?this.renderCard():d}</div>`}};F.styles=[lt,ot];Y([M({attribute:!1})],F.prototype,"segments",2);Y([M({attribute:!1})],F.prototype,"params",2);Y([c()],F.prototype,"access",2);Y([c()],F.prototype,"st",2);Y([c()],F.prototype,"list",2);Y([c()],F.prototype,"q",2);Y([c()],F.prototype,"card",2);Y([c()],F.prototype,"cardSt",2);Y([c()],F.prototype,"form",2);Y([c()],F.prototype,"errs",2);Y([c()],F.prototype,"busy",2);Y([c()],F.prototype,"error",2);Y([c()],F.prototype,"confirmDel",2);F=Y([st("water-customers-page")],F);var Ra=Object.defineProperty,Ta=Object.getOwnPropertyDescriptor,J=(t,e,a,i)=>{for(var r=i>1?void 0:i?Ta(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&Ra(e,a,r),r};let W=class extends Es{constructor(){super({viewKey:"sw.water.meters.view",collapseKey:"sw.water.meters.collapsed",route:"/infra/water/meters",access:et,onAccess:nt}),this.open=[],this.night={},this.rules=null,this.snooze=null,this.cq="",this.cands=[],this.candPhase="idle",this.picked=null,this.newName="",this.newKind="sub",this.adding=!1,this.addError="",this.loadedEvents=null,this.candTimer=0}disconnectedCallback(){window.clearTimeout(this.candTimer),super.disconnectedCallback()}willUpdate(t){t.has("params")&&this.params.get("add")==="1"&&this.candPhase==="idle"&&this.access.manage&&this.searchCands()}texts(){return{search:s("search"),view:s("view"),cards:s("cards"),table:s("table"),area:s("area"),areas:s("areas"),allAreas:s("allAreas"),fold:s("fold"),unfold:s("unfold"),addMeter:s("addMeter"),loadError:s("loadMetersError"),retry:s("retry")}}async fetchMeters(){const[t,e]=await Promise.all([w.listMeters(),w.events("open").catch(()=>null)]);return this.loadedEvents=e,t}async afterLoad(t,e){const a=this.loadedEvents;if(a&&(this.open=a.items),t){const i=await Pt();i&&(this.snooze=i.snooze),this.rules=de(i,et().night),this.night=await Ze(e,this.rules,et().zone)}}areaTree(){return Js(this.meters)}inArea(t,e){const a=e.startsWith("floor:")?e.slice(6):null;return a!==null?(t.floor_id??"")===a:Qe(t)===e}matchesSearch(t,e){return`${t.display_name} ${t.device_name??""} ${t.area_name??""}`.toLowerCase().includes(e)}openMeter(t){this.setParams({meter:t.id,add:null})}chip(t){return is(t,zt(t.id,this.open))}renderTiles(){const t=this.meters.filter(r=>r.status!=="retired"),e=r=>t.some(o=>o[r]!=null)?t.reduce((o,l)=>o+(l[r]??0),0)/1e3:null,a=t.filter(r=>r.state==="reporting").length,i=t.filter(r=>zt(r.id,this.open)==="leak").length;return n`<div class="tiles" data-tiles>
      <div class="tile"><div class="k">${s("tToday")}</div><div class="v"><span class="num" data-t="today">${_(e("today_l"))}</span><span class="u">${s("m3")}</span></div></div>
      <div class="tile"><div class="k">${s("tMonth")}</div><div class="v"><span class="num" data-t="month">${_(e("month_l"))}</span><span class="u">${s("m3")}</span></div></div>
      <div class="tile"><div class="k">${s("tReporting")}</div><div class="v"><span class="num" data-t="reporting">${a}</span><span class="u">${s("tOf",{n:t.length})}</span></div></div>
      <div class="tile"><div class="k">${s("tLeak")}</div><div class="v ${i?"alarm":""}" data-t-leak><span class="num" data-t="leaks">${i}</span><span class="u">${s("tMeters")}</span></div></div>
    </div>`}tableColumns(){return[{key:"name",label:s("colName"),render:t=>n`<b>${t.display_name}</b>`},{key:"area",label:s("colArea"),render:t=>n`${t.area_name??"-"}${this.narrow?d:n`<span class="mut">${t.floor_name?` · ${t.floor_name}`:""}</span>`}`},{key:"value",label:s("colReading"),kind:"num",render:t=>K(t.value_l)},{key:"today",label:s("colToday"),kind:"num",render:t=>K(t.today_l)},...this.narrow?[]:[{key:"month",label:s("colMonth"),kind:"num",render:t=>K(t.month_l)}],{key:"night",label:s("colNight"),kind:"num",render:t=>n`<span part=${zt(t.id,this.open)==="leak"?"bad":d}>${At(this.night[t.id])}</span>`},{key:"state",label:s("colState"),kind:"status",render:t=>this.chip(t)}]}renderTable(t){return n`<sw-table class="t card flush scrollx desk-only" data-meters-table .columns=${this.tableColumns()} .rows=${t}
      .rowAttrs=${e=>({"data-meter":String(e.id)})} @row-select=${e=>this.openMeter(e.detail.row)}></sw-table>`}renderCards(t){return n`<div class="cards desk-only" data-meters-cards>${t.map(e=>n`<div class="card mcard" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${a=>this.onKey(a,e)}>
      <div class="row"><b>${e.display_name}</b><span class="sp"></span>${this.chip(e)}</div>
      <div class="mut">${e.area_name??""}${e.floor_name?` · ${e.floor_name}`:""}</div>
      <div class="row base"><span class="big num">${K(e.today_l)}</span><span class="mut">${s("todayM3")}</span><span class="sp"></span><span class="mut num">${K(e.value_l)}</span></div>
      <div class="mut">${s("colNight")} <span class="num">${At(this.night[e.id])}</span>${typeof this.night[e.id]=="number"?` ${s("lph")}`:""}</div></div>`)}</div>`}renderRows(t){return n`<div class="list phone-only" style="flex-direction:column" data-meters-rows>${t.map(e=>n`<div class="li pick" role="button" tabindex="0" data-meter=${e.id} @click=${()=>this.openMeter(e)} @keydown=${a=>this.onKey(a,e)}>
      <div class="grow"><div class="t1">${e.display_name}</div><div class="t2">${e.area_name??""} · ${s("tToday")} <span class="num">${K(e.today_l)}</span> ${s("m3")}</div></div>
      <div class="rowend">${this.chip(e)}<div class="t2 num">${K(e.value_l)}</div></div></div>`)}</div>`}openAdd(){this.picked=null,this.newName="",this.newKind="sub",this.addError="",this.cq="",this.setParams({add:"1",meter:null}),this.searchCands()}async searchCands(){this.candPhase="loading";try{this.cands=await w.candidates(this.cq.trim()),this.candPhase="ready"}catch{this.candPhase="error"}}onCq(t){this.cq=t,window.clearTimeout(this.candTimer),this.candTimer=window.setTimeout(()=>void this.searchCands(),300)}pick(t){t.verdict==="rejected"||t.already_meter_id||(this.picked=t,this.newName=t.device_name||t.name)}async confirmAdd(){const t=this.picked;if(!(!t||this.adding)){if(!this.newName.trim())return void(this.addError=s("nameRequired"));this.adding=!0,this.addError="";try{await w.createMeter({source_ref:t.ref,display_name:this.newName.trim(),kind:this.newKind}),this.setParams({add:null}),this.toaster.show(s("added"),{ms:5e3}),await this.load(!1)}catch(e){this.addError=N(e)}finally{this.adding=!1}}}renderAdd(){return this.params.get("add")==="1"&&this.access.manage?n`<sw-dialog open wide heading=${s("addTitle")} data-add-dialog @close=${()=>this.setParams({add:null})}>
      <label class="inp"><sw-icon name="search" size="16"></sw-icon><input type="search" data-cand-search placeholder=${s("candSearch")} aria-label=${s("candSearch")} .value=${this.cq} @input=${e=>this.onCq(e.target.value)} /></label>
      <div class="cand list" data-candidates>
        ${this.candPhase==="loading"?n`<sw-state-panel state="loading" compact></sw-state-panel>`:d}
        ${this.candPhase==="error"?n`<sw-state-panel state="error" compact actionLabel=${s("retry")} @action=${()=>void this.searchCands()}></sw-state-panel>`:d}
        ${this.candPhase==="ready"&&!this.cands.length?n`<sw-state-panel icon="drop" state="empty" compact heading=${s("candNone")}></sw-state-panel>`:d}
        ${this.candPhase==="ready"?this.cands.map(e=>{const a=e.verdict==="rejected"||!!e.already_meter_id;return n`<div class="li ${a?"dis":"pick"}" role="button" tabindex=${a?-1:0} aria-disabled=${a?"true":"false"} aria-pressed=${this.picked?.ref===e.ref?"true":"false"} data-cand=${e.ref}
                @click=${()=>this.pick(e)} @keydown=${i=>{(i.key==="Enter"||i.key===" ")&&(i.preventDefault(),this.pick(e))}}>
                <div class="grow"><div class="t1">${e.device_name||e.name}</div><div class="t2 wrap">${[e.area_name,e.unit].filter(Boolean).join(" · ")}${e.verdict!=="ok"&&e.message?n` · <span class=${e.verdict==="rejected"?"bad":""}>${e.message}</span>`:d}</div></div>
                ${a?n`<span class="chip c-mut nodot">${s("candRejected")}</span>`:d}</div>`}):d}
      </div>
      ${this.picked?n`<div class="formgrid">
            <div class="fld"><label for="wnm">${s("meterName")}</label><div class="inp"><input id="wnm" data-add-name .value=${this.newName} @input=${e=>this.newName=e.target.value} /></div></div>
            <div class="fld"><label for="wnk">${s("meterKind")}</label><div class="inp"><select id="wnk" data-add-kind @change=${e=>this.newKind=e.target.value}>${as.map(e=>n`<option value=${e} ?selected=${e===this.newKind}>${Rt(e)}</option>`)}</select></div></div>
          </div>`:d}
      ${this.addError?n`<div class="alert err" role="alert" data-add-error>${this.addError}</div>`:d}
      <sw-button slot="footer" variant="primary" data-add-confirm ?disabled=${!this.picked||this.adding} @click=${()=>void this.confirmAdd()}>${s("add")}</sw-button>
      <sw-button slot="footer" @click=${()=>this.setParams({add:null})}>${s("cancel")}</sw-button>
    </sw-dialog>`:d}frame(t,e){return n`<div class=${t==="ready"?"page":d} data-water="meters" data-state=${t} aria-busy=${t==="loading"?"true":d}>${e}</div>`}renderForbidden(){return n`<sw-state-panel state="forbidden" data-water="meters" data-state="forbidden"></sw-state-panel>`}skeletonRow(t){return n`<div class="row skrow">${t}</div>`}renderEmpty(t){return n`<sw-state-panel icon="drop" state="empty" heading=${s("emptyMeters")}>${t}</sw-state-panel>`}renderNoResults(){return n`<sw-state-panel icon="drop" state="empty" compact heading=${s("noResults")} data-no-results></sw-state-panel>`}renderCard(t){return n`<water-meter-card .meterId=${t} ?canManage=${this.access.manage} ?canAck=${this.access.ack} .rules=${this.rules} .snooze=${this.snooze} .night=${this.night[t]}
          @close=${()=>this.setParams({meter:null})} @changed=${()=>void this.load(!1)}></water-meter-card>`}};W.styles=[lt,Ds,Bt`
      .mcard:focus-visible {
        outline: var(--sw-focus-w) solid var(--sw-focus);
        outline-offset: var(--sw-focus-offset);
      }
      .mcard .base {
        align-items: baseline;
      }
      .cand {
        display: flex;
        flex-direction: column;
        gap: 4px;
        max-block-size: 300px;
        overflow: auto;
      }
      .cand .li[aria-pressed='true'] {
        outline: 2px solid var(--sw-accent);
      }
    `,Ns,ot];J([c()],W.prototype,"open",2);J([c()],W.prototype,"night",2);J([c()],W.prototype,"rules",2);J([c()],W.prototype,"snooze",2);J([c()],W.prototype,"cq",2);J([c()],W.prototype,"cands",2);J([c()],W.prototype,"candPhase",2);J([c()],W.prototype,"picked",2);J([c()],W.prototype,"newName",2);J([c()],W.prototype,"newKind",2);J([c()],W.prototype,"adding",2);J([c()],W.prototype,"addError",2);W=J([st("water-meters-page")],W);var La=Object.defineProperty,Fa=Object.getOwnPropertyDescriptor,T=(t,e,a,i)=>{for(var r=i>1?void 0:i?Fa(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&La(e,a,r),r};const Ia=[1440,10080,43200],Te=/^\d{1,6}(\.\d{1,4})?$/,Le=(t=5)=>n`<div class="card" aria-busy="true">${Array.from({length:t},()=>n`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div></div>`)}</div>`;let E=class extends rt{constructor(){super(...arguments),this.bubbleSkin=new pt(this),this.segments=[],this.params=new URLSearchParams,this.access=et(),this.tariffs=null,this.tariffsErr=!1,this.shared=null,this.cfg=null,this.cfgLoaded=!1,this.snooze=Ct,this.addN="30",this.addU="min",this.snoozeErr="",this.toaster=new le(this,{ms:4e3}),this.vf=null,this.vErr="",this.busy=!1,this.error=""}get notice(){return this.toaster.text}connectedCallback(){super.connectedCallback(),this.stop=nt(t=>this.access=t),this.loadPrices(),this.loadAlerts()}disconnectedCallback(){this.stop?.(),super.disconnectedCallback()}get section(){const t=this.params.get("set");return t==="alerts"?"alerts":t==="prices"||this.access.manage||this.access.bills?"prices":"alerts"}async loadPrices(){if(!(!this.access.manage&&!this.access.bills))try{const[t,e]=await Promise.all([v.listTariffs(),v.sharedSettings().catch(()=>null)]);this.tariffs=t.items,this.shared=e,this.tariffsErr=!1}catch{this.tariffsErr=!0,this.tariffs=[]}}async loadAlerts(){const t=await Pt(!0);this.cfg=t,this.snooze=t?{...t.snooze,durations:[...t.snooze.durations]}:{...Ct,durations:[...Ct.durations]},this.cfgLoaded=!0}flash(t){this.toaster.show(t)}openVersion(t){const e=t?.current;this.vErr="",this.vf={tariffId:t?.id??null,name:"",from:oe(),water:e?.water_price??"",sewage:e?.sewage_price??"0",mode:e?.price_mode??this.shared?.default_price_mode??"ex_vat"}}async saveVersion(){const t=this.vf;if(!(!t||this.busy)){if(!t.tariffId&&!t.name.trim())return void(this.vErr=s("errName"));if(!/^\d{4}-\d{2}-\d{2}$/.test(t.from))return void(this.vErr=s("errDate"));if(!Te.test(t.water.trim())||Number(t.water)<=0||!Te.test(t.sewage.trim()||"0"))return void(this.vErr=s("errPrice"));this.busy=!0,this.vErr="";try{const e={effective_from:t.from,water_price:t.water.trim(),sewage_price:t.sewage.trim()||"0",price_mode:t.mode};t.tariffId?await v.addVersion(t.tariffId,e):await v.createTariff({name:t.name.trim(),...e}),this.vf=null,this.flash(s("saved")),await this.loadPrices()}catch(e){this.vErr=N(e)}finally{this.busy=!1}}}async deleteVersion(t,e){if(!this.busy&&await Ms({body:s("delVersionConfirm",{date:q(e.effective_from)}),danger:!0,confirmLabel:s("delVersion")})&&!this.busy){this.busy=!0,this.error="";try{await v.deleteVersion(t.id,e.id),await this.loadPrices()}catch(a){this.error=N(a)}finally{this.busy=!1}}}sharedLink(){const t=this.shared?.edit_link??"";return t.startsWith("#/system/")?t:We}versionColumns(t,e,a){return[{key:"from",label:s("colFrom"),render:i=>n`<span class="num">${q(i.effective_from)}</span> ${t.current?.id===i.id?n`<span class="chip" data-tone="ok" data-nodot>${s("current")}</span>`:d}${i.locked?n` <span class="chip" data-nodot data-locked>${s("locked")}</span>`:d}`},{key:"water",label:s("colWaterM3"),kind:"num",render:i=>x(i.water_price)},{key:"sewage",label:s("colSewageM3"),kind:"num",render:i=>x(i.sewage_price)},{key:"inc",label:s("colIncVat"),kind:"num",render:i=>{const r=i.price_inc_vat??ra(i.water_price,i.sewage_price,i.price_mode,t.vat_rate_percent??e);return r===null?"-":x(r)}},{key:"act",label:"",kind:"actions",render:i=>a&&!i.locked&&t.versions.length>1?n`<sw-button variant="ghost" size="sm" iconOnly icon="trash" label=${s("delVersion")} ?disabled=${this.busy} @click=${()=>void this.deleteVersion(t,i)}></sw-button>`:d}]}renderPrices(){if(!this.access.manage&&!this.access.bills)return n`<sw-state-panel state="forbidden" compact></sw-state-panel>`;if(this.tariffs===null)return Le();const t=this.shared?.vat.current?.rate_percent??null,e=this.access.manage,a=this.tariffsErr?n`<sw-state-panel state="error" heading=${s("loadTariffsError")} actionLabel=${s("retry")} @action=${()=>void this.loadPrices()}></sw-state-panel>`:n`${this.tariffs.length?d:n`<sw-state-panel icon="drop" state="empty" compact heading=${s("noTariffs")}></sw-state-panel>`}
        ${this.tariffs.map(r=>n`<div class="card flush" data-tariff=${r.id}>
          <div class="hd" style="padding:14px 16px 0"><b>${r.name}</b><span class="sp"></span><span class="mut">${s("usedBy",{n:r.used_by})}</span>
            ${e?n`<sw-button size="sm" data-new-version @click=${()=>this.openVersion(r)}>${s("newVersion")}</sw-button>`:d}</div>
          <sw-table bare static-rows class="t" .columns=${this.versionColumns(r,t,e)} .rows=${r.versions}
            .rowAttrs=${o=>({"data-version":String(o.id)})}></sw-table></div>`)}
        ${e?n`<sw-button icon="plus" style="align-self:flex-start" data-new-tariff @click=${()=>this.openVersion(null)}>${s("newTariff")}</sw-button>`:d}`,i=n`<div class="card" data-card="shared"><div class="hd"><b>${s("sharedTitle")}</b></div>
      <div class="mut" style="margin-block-end:10px">${s("sharedNote")}</div>
      <dl class="kv"><dt>${s("vatInForce")}</dt><dd class="num" data-vat>${t===null?"-":`${t}%`}</dd></dl>
      <a class="btn sm" style="margin-block-start:10px;align-self:flex-start" href=${this.sharedLink()} data-shared-link>${s("toShared")}</a></div>`;return n`<div class="cols side"><div class="col">${a}${this.error?n`<div class="alert err" role="alert">${this.error}</div>`:d}</div><div class="col">${i}</div></div>`}renderVersionDialog(){const t=this.vf;if(!t)return d;const e=(a,i)=>this.vf={...t,[a]:i};return n`<elec-dialog open heading=${t.tariffId?s("newVersion"):s("newTariff")} data-dialog="version" @close=${()=>this.vf=null}>
      <div class="formgrid">
        ${t.tariffId?d:n`<sw-field class="fld wide" label=${s("tariffName")}><input id="wtn" data-tariff-name .value=${t.name} @input=${a=>e("name",a.target.value)} /></sw-field>`}
        <sw-field class="fld" label=${s("colFrom")}><input id="wtf" type="date" lang=${qe()} class="ltr" .value=${t.from} @change=${a=>e("from",a.target.value)} /></sw-field>
        <div class="fld"><span class="lbl">${s("priceMode")}</span><sw-segmented label=${s("priceMode")} value=${t.mode} @change=${a=>e("mode",a.detail.value)}
          .options=${[{value:"ex_vat",label:s("modeEx")},{value:"inc_vat",label:s("modeInc")}]}></sw-segmented></div>
        <sw-field class="fld" label=${s("colWaterM3")} unit="₪"><input id="wtw" class="ltr" inputmode="decimal" data-water-price .value=${t.water} @input=${a=>e("water",a.target.value)} /></sw-field>
        <sw-field class="fld" label=${s("colSewageM3")} unit="₪"><input id="wts" class="ltr" inputmode="decimal" data-sewage-price .value=${t.sewage} @input=${a=>e("sewage",a.target.value)} /></sw-field>
      </div>
      ${this.vErr?n`<div class="alert err" role="alert">${this.vErr}</div>`:d}
      <sw-button variant="primary" slot="actions" data-confirm ?disabled=${this.busy} @click=${()=>void this.saveVersion()}>${s("save")}</sw-button>
      <sw-button slot="actions" @click=${()=>this.vf=null}>${s("cancel")}</sw-button>
    </elec-dialog>`}setSnooze(t){this.snooze=t,this.snoozeErr=Ht(t)??""}addDuration(){const t=ia(Number(this.addN),this.addU);!Number.isFinite(t)||t<=0||this.snooze.durations.includes(t)||this.setSnooze({...this.snooze,durations:[...this.snooze.durations,t].sort((e,a)=>e-a)})}removeDuration(t){const e=this.snooze;if(e.durations.length<2)return void(this.snoozeErr=s("keepOne"));const a=e.durations.filter(i=>i!==t);this.setSnooze({...e,durations:a,default:a.includes(e.default)?e.default:a[0]})}async saveSnooze(){if(!this.cfg)return;const t=Ht(this.snooze);if(t)return void(this.snoozeErr=t);if(!this.busy){this.busy=!0,this.snoozeErr="";try{const e=await w.saveSnooze(this.snooze,this.cfg?.row_version);this.cfg=this.cfg?{...this.cfg,snooze:e.snooze,row_version:e.row_version}:e,await Pt(!0),this.flash(s("saved"))}catch(e){this.snoozeErr=e instanceof gt&&e.code==="revision_conflict"?s("conflict"):N(e),e instanceof gt&&e.code==="revision_conflict"&&await this.loadAlerts()}finally{this.busy=!1}}}renderAlerts(){if(!this.cfgLoaded)return Le();if(!this.cfg)return n`<div class="card" data-card="snooze" data-sn-unreadable><div class="hd"><b>${s("snoozeCard")}</b></div><div class="mut">${s("alertsUnreadable")}</div></div>`;const t=this.access.configure&&(this.cfg?.can_edit??!0),e=this.snooze,a=this.cfg?.rules??Je,i=[...new Set([...Ia,e.max])].sort((o,l)=>o-l),r=JSON.stringify(e)!==JSON.stringify(this.cfg?.snooze??Ct);return n`<div class="cols side"><div class="col"><div class="card" data-card="snooze"><div class="hd"><b>${s("snoozeCard")}</b></div>
        <div class="fld"><span class="lbl">${s("snoozeDurations")}</span><div class="chips-ed" data-sn-chips>
          ${e.durations.map(o=>n`<span class="chip nodot" data-duration=${o}>${ut(o)}${t?n`<button type="button" aria-label=${s("removeDuration",{d:ut(o)})} data-sn-del=${o} @click=${()=>this.removeDuration(o)}><sw-icon name="close" size="13"></sw-icon></button>`:d}</span>`)}
          ${t?n`<span class="row" style="gap:6px;flex-wrap:nowrap"><input type="number" min="1" aria-label=${s("snoozeAddValue")} style="inline-size:76px" data-sn-n .value=${this.addN} @input=${o=>this.addN=o.target.value} />
            <select aria-label=${s("snoozeUnit")} style="inline-size:96px" data-sn-u @change=${o=>this.addU=o.target.value}>
              <option value="min" ?selected=${this.addU==="min"}>${s("uMin")}</option><option value="hour" ?selected=${this.addU==="hour"}>${s("uHour")}</option><option value="day" ?selected=${this.addU==="day"}>${s("uDay")}</option></select>
            <sw-button size="sm" data-sn-add @click=${()=>this.addDuration()}>${s("add")}</sw-button></span>`:d}</div></div>
        <div class="formgrid" style="margin-block-start:12px">
          <div class="fld"><label for="sn-def">${s("snoozeDefault")}</label><select id="sn-def" data-sn-def ?disabled=${!t} @change=${o=>this.setSnooze({...e,default:Number(o.target.value)})}>${e.durations.map(o=>n`<option value=${o} ?selected=${o===e.default}>${ut(o)}</option>`)}</select></div>
          <div class="fld"><label for="sn-max">${s("snoozeMax")}</label><select id="sn-max" data-sn-max ?disabled=${!t} @change=${o=>this.setSnooze({...e,max:Number(o.target.value)})}>${i.map(o=>n`<option value=${o} ?selected=${o===e.max}>${ut(o)}</option>`)}</select></div>
        </div>
        ${this.snoozeErr?n`<div class="msg" role="alert" data-sn-error>${this.snoozeErr}</div>`:d}
        ${t?n`<div class="row" style="margin-block-start:12px"><sw-button variant="primary" data-sn-save ?disabled=${this.busy||!r||!!Ht(e)} @click=${()=>void this.saveSnooze()}>${s("save")}</sw-button></div>`:n`<div class="mut" style="margin-block-start:10px">${s("noConfigure")}</div>`}
      </div></div>
      <div class="col"><div class="card" data-card="rules"><div class="hd"><b>${s("rulesCard")}</b></div><dl class="kv">
        <dt>${s("rWindow")}</dt><dd class="num">${a.night_from}-${a.night_to}</dd><dt>${s("rThreshold")}</dt><dd>${a.night_min_lph} ${s("lph")}</dd><dt>${s("rDuration")}</dt><dd>${ns(a.night_min_intervals*15)}</dd></dl>
        <div class="mut" style="margin-block-start:8px">${s("rulesReadonly")}</div></div></div></div>`}render(){if(!this.access.manage&&!this.access.configure)return n`<sw-state-panel state="forbidden" data-water="settings" data-state="forbidden"></sw-state-panel>`;const t=this.section,e=a=>g("/infra/water/settings",{set:a});return n`<div class="page" data-water="settings" data-state="ready" data-section=${t}>
      <sw-segmented class="sect-nav" label=${s("sections")} data-set-nav value=${t} @change=${a=>e(a.detail.value)}
        .options=${[...this.access.manage||this.access.bills?[{value:"prices",label:s("sTariffs"),attrs:{"data-set":"prices"}}]:[],{value:"alerts",label:s("sAlerts"),attrs:{"data-set":"alerts"}}]}></sw-segmented>
      ${this.notice?n`<div class="notice" role="status" data-notice>${this.notice}</div>`:d}
      ${t==="prices"?this.renderPrices():this.renderAlerts()}
      ${this.renderVersionDialog()}
    </div>`}};E.styles=[lt,ot];T([M({attribute:!1})],E.prototype,"segments",2);T([M({attribute:!1})],E.prototype,"params",2);T([c()],E.prototype,"access",2);T([c()],E.prototype,"tariffs",2);T([c()],E.prototype,"tariffsErr",2);T([c()],E.prototype,"shared",2);T([c()],E.prototype,"cfg",2);T([c()],E.prototype,"cfgLoaded",2);T([c()],E.prototype,"snooze",2);T([c()],E.prototype,"addN",2);T([c()],E.prototype,"addU",2);T([c()],E.prototype,"snoozeErr",2);T([c()],E.prototype,"vf",2);T([c()],E.prototype,"vErr",2);T([c()],E.prototype,"busy",2);T([c()],E.prototype,"error",2);E=T([st("water-settings-page")],E);var Ba=Object.defineProperty,Ua=Object.getOwnPropertyDescriptor,Z=(t,e,a,i)=>{for(var r=i>1?void 0:i?Ua(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&Ba(e,a,r),r};const Fe={today:"rToday","7d":"r7d","30d":"r30d",prev:"rPrevMonth"},Ie="sw.water.usage.range",xt=t=>String(t).padStart(2,"0"),Be=t=>{const[e,a]=t.split(":").map(Number);return e*60+(a||0)};function Gt(t,e=new Date){const a=new Date(e.getFullYear(),e.getMonth(),e.getDate());if(t==="today")return{from:a,to:e,days:1};if(t==="prev"){const r=new Date(e.getFullYear(),e.getMonth()-1,1),o=new Date(e.getFullYear(),e.getMonth(),1);return{from:r,to:o,days:Math.round((o.getTime()-r.getTime())/864e5)}}const i=t==="7d"?7:30;return{from:new Date(a.getFullYear(),a.getMonth(),a.getDate()-(i-1)),to:e,days:i}}function re(t,e,a){if(!e)return!1;const i=Be(e.night_from),r=Be(e.night_to),o=Is(t,a);return i<=r?o>=i&&o<r:o>=i||o<r}function Va(t,e,a,i,r){const o=t.series??[];if(e==="today")return o.map(u=>{const h=new Date(u.start);return{label:xt(H(h,r).h),value:(u.litres??0)/1e3,win:re(h,a,r)}});const l=new Map;for(const u of o){const h=new Date(u.start),y=He(h,r),m=H(h,r),B=l.get(y)??{value:0,night:0,day:m.d,month:m.mo};B.value+=(u.litres??0)/1e3,re(h,a,r)&&(B.night+=(u.litres??0)/1e3),l.set(y,B)}return[...l.entries()].map(([u,h])=>({label:String(h.day),value:h.value,night:a?h.night:void 0,leak:i.has(u),title:a?`${xt(h.day)}.${xt(h.month)}: ${_(h.value)} ${s("m3")}, ${s("night")} ${Math.round(h.night*1e3)} ${s("litre")}`:`${xt(h.day)}.${xt(h.month)}: ${_(h.value)} ${s("m3")}`}))}function qa(t){return[{key:"name",label:s("colName"),render:e=>n`<b>${e.display_name}</b>`},{key:"area",label:s("colArea"),render:e=>n`${e.area_name??"-"}<span class="mut hb-tablet">${e.floor_name?` · ${e.floor_name}`:""}</span>`},{key:"usage",label:s("colUsage"),kind:"num",render:e=>_(e.litres===null?null:e.litres/1e3)},{key:"share",label:s("colShare"),render:e=>{const a=e.share===null?0:Math.round(e.share*100);return n`<span part="share"><i part="share-track"><b part="share-fill" style="width:${a}%"></b></i><span class="num mut">${a}%</span></span>`}},{key:"vs",label:s("colVsPrev"),kind:"num",render:e=>{const a=t.change(e.litres,e.previous_litres);return n`<span part=${a===null||a===0?d:a>0?"up":"down"}>${t.sign(a)}</span>`}},{key:"night",label:s("colNight"),kind:"num",render:e=>t.byM.has(e.meter_id)?At(t.night[e.meter_id]):"-"}]}let j=class extends rt{constructor(){super(...arguments),this.bubbleSkin=new pt(this),this.segments=[],this.params=new URLSearchParams,this.range=va(Ie,"30d"),this.data=null,this.meters=[],this.leakDays=new Set,this.night={},this.rules=null,this.phase="loading",this.error="",this.access=et(),this.chartW=640,this.seq=0,this.ro=null,this.observed=null}connectedCallback(){super.connectedCallback(),this.stop=nt(t=>this.access=t),this.load()}disconnectedCallback(){this.stop?.(),this.ro?.disconnect(),this.ro=null,this.observed=null,super.disconnectedCallback()}updated(){const t=this.renderRoot.querySelector("[data-usage-chart]");t!==this.observed&&(this.ro?.disconnect(),this.observed=t,!(!t||typeof ResizeObserver!="function")&&(this.ro??=new ResizeObserver(e=>{const a=Math.floor(e[e.length-1].contentRect.width);a>0&&Math.abs(a-this.chartW)>1&&(this.chartW=a)}),this.ro.observe(t)))}async load(){const t=++this.seq;this.phase="loading";const e=Gt(this.range);try{const a=await Pt();this.rules=de(a,et().night);const[i,r,o]=await Promise.all([w.consumption(e.from.toISOString(),e.to.toISOString(),"1h"),w.listMeters(),w.events("all").catch(()=>({items:[]}))]);if(t!==this.seq)return;this.data=i,this.meters=r,this.leakDays=new Set(o.items.filter(l=>l.kind==="night_flow").map(l=>He(new Date(l.opened_at),V()))),this.phase="ready",this.night=await Ze(r,this.rules,V())}catch(a){if(t!==this.seq)return;this.error=N(a),this.phase="error"}}setRange(t){this.range=t,$a(Ie,t),this.load()}csv(){const t=Gt(this.range),e=document.createElement("a");e.href=w.consumptionCsvUrl(t.from.toISOString(),t.to.toISOString(),ue()),e.download="",e.click()}renderHead(){return n`<div class="row head">
      <sw-segmented class="ranges" label=${s("range")} data-ranges value=${this.range} @change=${t=>this.setRange(t.detail.value)}
        .options=${["today","7d","30d","prev"].map(t=>({value:t,label:s(Fe[t]),attrs:{"data-range":t}}))}></sw-segmented>
      <span class="sp"></span>
      <sw-button icon="download" data-csv ?disabled=${this.phase!=="ready"||!this.data?.items.length} @click=${()=>this.csv()}>${s("csv")}</sw-button>
    </div>`}render(){if(!this.access.view)return n`<sw-state-panel state="forbidden" data-water="usage" data-state="forbidden"></sw-state-panel>`;if(this.phase==="loading")return n`<div class="page" data-water="usage" data-state="loading" aria-busy="true">${this.renderHead()}<div class="card">${Array.from({length:7},()=>n`<div class="row skrow"><div class="skl" style="inline-size:30%"></div><span class="sp"></span><div class="skl" style="inline-size:14%"></div><div class="skl" style="inline-size:10%"></div></div>`)}</div></div>`;if(this.phase==="error"||!this.data)return n`<div class="page" data-water="usage" data-state="error">${this.renderHead()}<sw-state-panel state="error" heading=${s("loadUsageError")} hint=${this.error} actionLabel=${s("retry")} @action=${()=>void this.load()}></sw-state-panel></div>`;const t=this.data;if(!t.items.length)return n`<div data-water="usage" data-state="empty"><sw-state-panel icon="drop" state="empty" heading=${s("emptyUsage")}>${this.access.manage?n`<sw-button variant="primary" icon="plus" data-add-meter @click=${()=>g("/infra/water/meters",{add:"1"})}>${s("addMeter")}</sw-button>`:d}</sw-state-panel></div>`;const e=Gt(this.range),a=t.total_litres,i=t.previous_total_litres,r=a!==null&&i?Math.round((a-i)/i*100):null,o=V(),l=Va(t,this.range,this.rules,this.leakDays,o),u=(t.series??[]).filter(f=>f.litres!==null&&re(new Date(f.start),this.rules,o)),h=u.length?Math.round(u.reduce((f,U)=>f+(U.litres??0),0)/u.length):null,y=this.rules?`${this.rules.night_from}-${this.rules.night_to}`:"",m=new Map(this.meters.map(f=>[f.id,f])),B=[...t.items].sort((f,U)=>(U.litres??-1)-(f.litres??-1)),p=(f,U)=>f===null||!U?null:Math.round((f-U)/U*100),Q=f=>f===null?"-":`${f>0?"+":""}${f}%`,at=f=>f===null||f===0?"":f>0?"up":"down";return n`<div class="page fit" data-water="usage" data-state="ready">
      ${this.renderHead()}
      <div class="tiles" data-tiles>
        <div class="tile"><div class="k">${s("tTotal")}</div><div class="v"><span class="num" data-t="total">${_(a===null?null:a/1e3)}</span><span class="u">${s("m3")}</span></div></div>
        <div class="tile"><div class="k">${s("tVsPrev")}</div><div class="v ${at(r)}"><span class="num" data-t="vs">${Q(r)}</span></div></div>
        <div class="tile"><div class="k">${s("tDailyAvg")}</div><div class="v"><span class="num" data-t="avg">${_(a===null?null:a/1e3/Gs(e))}</span><span class="u">${s("m3")}</span></div></div>
        <div class="tile"><div class="k">${s("tNightAvg")}</div><div class="v"><span class="num" data-t="night">${h??"-"}</span><span class="u">${s("lph")}</span></div></div>
      </div>
      <div class="card">
        <div class="hd"><h3 class="sec">${this.range==="today"?s("hourlyUsage"):s("dailyUsage")}</h3><span class="sp"></span>
          <div class="legend"><span><i style="background:var(--sw-accent)"></i>${s("legendDay")}</span>${this.rules?n`<span><i style="background:color-mix(in srgb, var(--sw-heading, var(--sw-text)) 55%, var(--sw-surface-3))"></i>${s("legendNight",{w:y})}</span>`:d}<span><i style="background:var(--sw-danger)"></i>${s("legendLeak")}</span></div></div>
        <div class="usage-chart" data-usage-chart>${rs(l,`${s("dailyUsage")} · ${s(Fe[this.range])}`,f=>f.toFixed(f<10?2:1),this.chartW)}</div>
      </div>
      <sw-table class="t card flush desk-only fitbox" static-rows data-usage-table .rows=${B}
        .columns=${qa({byM:m,night:this.night,change:p,sign:Q})}
        .rowAttrs=${f=>({"data-meter":String(f.meter_id)})}></sw-table>
      <div class="list phone-only" style="flex-direction:column" data-usage-rows>${B.map(f=>{const U=p(f.litres,f.previous_litres);return n`<div class="li"><div class="grow"><div class="t1">${f.display_name}</div><div class="t2">${f.area_name??""} · <span class="num">${f.share===null?0:Math.round(f.share*100)}%</span> · ${s("vsPrevShort")} <span class="num ${at(U)}">${Q(U)}</span> · ${s("night")} ${At(this.night[f.meter_id])}</div></div>
          <div class="amt num">${_(f.litres===null?null:f.litres/1e3)} ${s("m3")}</div></div>`})}</div>
    </div>`}};j.styles=[lt,ot];Z([M({attribute:!1})],j.prototype,"segments",2);Z([M({attribute:!1})],j.prototype,"params",2);Z([c()],j.prototype,"range",2);Z([c()],j.prototype,"data",2);Z([c()],j.prototype,"meters",2);Z([c()],j.prototype,"leakDays",2);Z([c()],j.prototype,"night",2);Z([c()],j.prototype,"rules",2);Z([c()],j.prototype,"phase",2);Z([c()],j.prototype,"error",2);Z([c()],j.prototype,"access",2);Z([c()],j.prototype,"chartW",2);j=Z([st("water-usage-page")],j);var Wa=Object.defineProperty,ja=Object.getOwnPropertyDescriptor,Wt=(t,e,a,i)=>{for(var r=i>1?void 0:i?ja(e,a):e,o=t.length-1,l;o>=0;o--)(l=t[o])&&(r=(i?l(e,a,r):l(r))||r);return i&&r&&Wa(e,a,r),r};const ne=ws.map(t=>({id:t.id,label:t.label,tag:`water-${t.id}-page`,money:ys.includes(t.id),manage:bs.includes(t.id)}));function Ka(t){const e=t[1]==="water"?t[2]:void 0;return ne.find(a=>a.id===e)?.id??"meters"}function Ue(t,e){return e.view&&(!t.money||e.bills)&&(!t.manage||gs(e))}let bt=class extends rt{constructor(){super(...arguments),this.bubbleSkin=new pt(this),this.route=null,this.access=et(),this.alerts=qs(),this.tabsMode=new ms(this,"area"),this.pagesChip=null}connectedCallback(){super.connectedCallback(),this.stop=nt(t=>this.access=t),this.stopCount=js(t=>this.alerts=t),fe()}disconnectedCallback(){this.stop?.(),this.stopCount?.(),ve(this),this.pagesChip=null,super.disconnectedCallback()}body(t,e){const a=this.access,i=this.route;if(!a.loaded)return n`<sw-state-panel state="loading" data-water=${t} data-state="loading"></sw-state-panel>`;if(a.failed)return n`<sw-state-panel state="error" heading=${s("loadMetersError")} actionLabel=${s("retry")} data-water=${t} data-state="error" @action=${()=>void fe()}></sw-state-panel>`;if(!a.enabled)return n`<sw-state-panel state="stale" heading=${s("offTitle")} hint=${s("offHint")} data-water=${t} data-state="off">
        ${a.manage||a.configure?n`<sw-button size="sm" data-to-settings @click=${()=>g(We.slice(1))}>${s("toSettings")}</sw-button>`:d}
      </sw-state-panel>`;if(!Ue(e,a))return n`<sw-state-panel state="forbidden" data-water=${t} data-state="forbidden"></sw-state-panel>`;if(!customElements.get(e.tag))return n`<sw-state-panel icon="drop" state="empty" heading=${s("noScreen")} data-water=${t} data-state="empty"></sw-state-panel>`;const r=Os(e.tag);return Rs`<${r} .segments=${(i?.segments??[]).slice(3)} .params=${i?.params??new URLSearchParams}></${r}>`}render(){const t=this.access,e=Ka(this.route?.segments??[]),a=ne.find(h=>h.id===e),r=t.loaded&&!t.failed&&t.enabled&&t.view?ne.filter(h=>Ue(h,t)):[],o=fs("infra.water",r.map(h=>({id:h.id,label:h.label,href:`#/infra/water/${h.id}`,...h.id==="alerts"&&this.alerts?{count:this.alerts}:{}})),X()),l=o.length>0&&Ts(this.tabsMode.value,o.length);this.pagesChip=l?Ls(s("pageRow"),o,e,h=>g(`/infra/water/${h}`)):null;const u=l||!o.length?d:n`<sw-tabs .items=${o} .active=${e} .variant=${vs("infra.water")} data-infra-pages></sw-tabs>`;return n`<sw-page heading=${s("tab")} data-infra-page="water">${u===d?d:n`<div class="rows" data-water-shell>${u}</div>`}<div class="body" data-page=${e}>${this.body(e,a)}</div></sw-page>`}updated(){this.pagesChip?$s(this,this.pagesChip):ve(this)}};bt.styles=[Bt`
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 100%;
      inline-size: 100%;
    }
    sw-page {
      flex: 1 1 auto;
      min-block-size: 0;
    }
    .rows {
      display: flex;
      flex-direction: column;
      gap: 8px;
      min-inline-size: 0;
    }
    .body {
      min-inline-size: 0;
    }
    .body > * {
      display: block;
    }
    /* WKWATER-POLISH-2331 (NOSCROLL-297, as infra-electricity.ts): the control pages - meters, usage, alerts - take the height left under
       the tab rows; their table (or cards) and the areas tree scroll inside their own boxes (screens/water/page-*.ts, water/styles.ts
       .page.fit). The documents (accounts, bills, customers, settings) keep the page scroll. */
    @media (min-width: 900px) {
      .body[data-page='meters'],
      .body[data-page='usage'],
      .body[data-page='alerts'] {
        flex: 1 1 auto;
        min-block-size: 0;
        display: flex;
        flex-direction: column;
      }
      .body[data-page='meters'] > *,
      .body[data-page='usage'] > *,
      .body[data-page='alerts'] > * {
        flex: 1 1 auto;
        min-block-size: 0;
        display: flex;
        flex-direction: column;
      }
    }
  `,ot];Wt([M({attribute:!1})],bt.prototype,"route",2);Wt([c()],bt.prototype,"access",2);Wt([c()],bt.prototype,"alerts",2);bt=Wt([st("infra-water")],bt);export{bt as InfraWater};
