import{n as I,k_ as g,A as o,b as r,hc as O,z as _,c as z,gt as U,E as y,o as u,q as D}from"./index-quW4A4Qy.js";import{m as p,w as t,a as f,k,b as R,s as M,e as C,c as T,n as K,d as B,l as q,f as F,g as W,M as j}from"./ui-Ce9M1Zkq.js";import{M as H,u as G,v as V,o as J,w as Y,x as Z,p as Q,y as X,z as ee}from"./meter-card-base-6lVZvFmR.js";import{S as te}from"./shared-edit-tLRCOwGK.js";import{c as se}from"./edit-conflict-box-BKnNBc8J.js";import{b as A}from"./format-DqcCWK5f.js";import{o as ae,k as ie}from"./reading-use-B4eEGDks.js";import{a as w,b as S,c as re,f as le,d as ne,e as oe}from"./zone-time-Ccu8Spqn.js";import{e as de}from"./styles-CcV5v6ks.js";import{R as ce}from"./read-back-eUMdqEI1.js";import{T as he}from"./toast-controller-BPX0Tkjm.js";import{s as pe}from"./seen-dRfXGfiL.js";const fe=I`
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
  svg.chart .gap {
    stroke: var(--sw-text-3);
    stroke-width: calc(var(--sw-s-1) / 2); /* RELEASE-2580-TRAIN: 2 px on the scale (design ratchet) */
    stroke-dasharray: 3 3;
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
  /* the two files of a bill go to the next line together (BILL-PDF-ENGLISH-2810) */
  .pdfs {
    display: inline-flex;
    gap: inherit;
    margin-inline-start: auto;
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
  /* a sheet's form keeps its save / cancel row in view: the row sticks to the foot of the scrolling sheet body. FORM-ERROR-SEEN-2820: the
     answer of the server stands in it, over the buttons: at the end of the form it stayed under this bar or below the edge of the sheet */
  .formacts {
    display: flex;
    flex-direction: column;
    gap: var(--sw-s-3);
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
  .pay {
    display: flex;
    flex-wrap: wrap;
    gap: var(--sw-s-1) var(--sw-s-4);
    padding: var(--sw-s-2) var(--sw-s-3);
    border: thin solid var(--sw-border-strong);
    border-radius: var(--sw-r-sm);
    overflow-wrap: anywhere;
  }
  .pay > div {
    flex: 1 1 15em;
    min-inline-size: 0;
  }
  .pay .it {
    display: inline-block; /* a number goes to the next line whole */
    max-inline-size: 100%;
    margin-inline-end: var(--sw-s-3);
    vertical-align: top;
  }
  .pay bdi {
    font-weight: var(--sw-fw-semibold);
  }
  .pay .pt {
    white-space: pre-line;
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
    /* METERS-WIDTH-2820: the four columns of a bill with large amounts do not fit between the wide margins on a phone */
    .paper {
      padding-inline: var(--sw-s-3);
    }
    .paper th,
    .paper td {
      padding-inline: var(--sw-s-1);
    }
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
`,ge=[de,fe],Ue=I`
  .fitsec {
    display: block;
  }
  [data-alerts-region] sw-table {
    --sw-table-min: 0;
  }
  .pg {
    display: inline-flex;
    align-items: center;
    gap: var(--sw-s-2);
  }
  .more-row {
    justify-content: center;
    padding-block: var(--sw-s-2);
  }
  @media screen and (min-width: 64em) and (min-height: 35em) { /* RELEASE-2580-TRAIN: 1024 x 560 px (media queries: 1em = 16px) */
    :host([data-fit][data-long-lists='paged']) [data-alerts-region] {
      overflow: hidden;
    }
  }
`,ue=e=>!!e&&(e.unusual||!e.divided&&e.typical_daily_litres===null);function me(e,s=!1){const i={v:p(e.litres),from:w(e.from,g()),to:w(e.to,g())};return r`<div data-reading-use=${e.unusual?"unusual":"unknown"}>
    ${e.unusual?r`<div><b>${t("readingUseHigh")}</b></div>`:o}
    <div data-reading-use-amount>${t(e.divided?"readingUseDivided":s?"readingUseBill":"readingUseAdd",i)}</div>
    <div>${e.typical_daily_litres===null?t("readingUseUnknown"):t("readingUseTypical",{e:p(e.expected_litres),d:p(e.typical_daily_litres)})}</div></div>`}var ve=Object.defineProperty,we=Object.getOwnPropertyDescriptor,h=(e,s,i,a)=>{for(var l=a>1?void 0:a?we(s,i):s,n=e.length-1,d;n>=0;n--)(d=e[n])&&(l=(a?d(s,i,l):d(l))||l);return a&&l&&ve(s,i,l),l};const P={hours:"r24h",days:"r30d",months:"r12m"},L={first:"reasonFirst",replaced:"reasonReplaced",source_changed:"reasonSource"},be=e=>String(e).padStart(2,"0"),$e=(e,s)=>{const[i,a]=s.night_from.split(":").map(Number),[l,n]=s.night_to.split(":").map(Number),d=i*60+a,m=l*60+n;return d<=m?e>=d&&e<m:e>=d||e<m},xe={name:{of:["name"]},kind:{of:["kind"]}},ye={place:{of:["place"]}},N=e=>({name:e.display_name??"",kind:e.kind,place:X(e.place)});let c=class extends H{constructor(){super("hours"),this.canAck=!1,this.readingAt="",this.rules=null,this.snooze=null,this.night=void 0,this.nightLate=null,this.bars=[],this.gaps=[],this.alerts=[],this.readings=[],this.toaster=new he(this,{ms:4e3}),this.back=new ce(this,()=>this.readAgain()),this.f1="",this.f2="",this.f3="",this.replacePv=null,this.readingUse=null,this.replaceOk=!1,this.readingKept="",this.replaceAsk=0,this.listsStale=!1,this.unit="m3",this.places=null,this.form=null,this.formOf=null,this.refused=!1,this.alertsSeq=0,this.readingsSeq=0}get notice(){return this.toaster.text}updated(e){e.get("dlg")!=="reading"||this.dlg||(this.readingKept&&this.fire("reading-saved"),this.readingAt&&this.fire("close"))}beforeLoad(){this.back.forget()}fetchDetail(){return f.meter(this.meterId)}async afterLoad(e){this.canManage&&this.loadReadings(),this.readingAt&&this.canManage&&this.openDlg("reading"),await this.loadAlerts(),e()&&this.loadSeries()}titles(e){return{heading:e.display_name??"",subheading:[k(e.kind),O(e).name,e.floor_name].filter(Boolean).join(" · ")}}texts(){return{loadError:t("cardLoadError"),retry:t("retry")}}async loadAlerts(){const e=++this.alertsSeq,s=this.meterId;let i;try{i=(await f.events("open",s)).items}catch{e===this.alertsSeq&&s===this.meterId&&(this.listsStale=!0);return}e!==this.alertsSeq||s!==this.meterId||(this.alerts=i,this.listsStale=!1)}async loadReadings(){const e=++this.readingsSeq,s=this.meterId;let i;try{i=await f.manualReadings(s)}catch(a){return e===this.readingsSeq&&s===this.meterId&&(this.listsStale=!0),_(a)}return e!==this.readingsSeq||s!==this.meterId||(this.readings=i,this.listsStale=!1),""}async readAgain(){const e=(await Promise.all([this.loadReadings(),this.refresh()])).find(Boolean)??"";return e||this.back.landed(),e}async fetchSeries(e,s,i,a){const{items:l,gaps:n=[]}=await f.use(this.meterId,s,i,a),d=g();return()=>{const m=R(this.meterId,this.alerts)==="leak",x=this.rules;if(this.gaps=n,e==="hours")this.bars=l.map(v=>{const b=S(new Date(v.start),d),$=x?$e(b.h*60+b.mi,x):!1;return{label:be(b.h),value:v.litres??0,win:$,leak:$&&m}});else if(e==="days")this.bars=l.map(v=>({label:String(S(new Date(v.start),d).d),value:(v.litres??0)/1e3,mark:G(v.gap)}));else{const v=new Map;for(const b of l){const $=S(new Date(b.start),d),E=`${$.mo}/${String($.y).slice(2)}`;v.set(E,(v.get(E)??0)+(b.litres??0)/1e3)}this.bars=[...v.entries()].map(([b,$])=>({label:b,value:$}))}}}flash(e){this.toaster.show(e)}async act(e,s){if(this.busy)return;const i={id:this.meterId};this.busy=!0,this.actionError="";try{const a=await e();this.isOn(i)&&s?.(a),this.fire("changed")}catch(a){if(!this.isOn(i))return;this.actionError=a instanceof z&&a.code==="revision_conflict"?t("conflict"):_(a),a instanceof z&&a.code==="revision_conflict"&&(await this.refresh(),this.takeIn()&&(this.actionError=""))}finally{this.busy=!1}}ack(e){this.act(()=>f.ack(e.id),()=>{this.flash(t("acked")),this.loadAlerts()})}doSnooze(e,s){const i=this.snooze&&s!==null?s:void 0;this.act(()=>f.snooze(e.id,i),a=>{this.flash(M(a,i,new Date,g())),this.loadAlerts()})}async setLimit(e){const s=this.detail;return s?V(s,async()=>this.show(await f.meter(s.id)),i=>i.max_flow_lph,i=>f.patchMeter(i,{max_flow_lph:e})):null}openDlg(e){const s=this.detail;this.readingUse=null,this.readingKept="",this.actionError="",e==="rename"&&this.begin(xe),this.f1=e==="replace"?s?.value_l!=null?String(s.value_l/1e3):"":e==="reading"?re(this.readingAt?new Date(this.readingAt):new Date,g()):"",this.f2="",this.f3="",this.replacePv=null,this.replaceOk=!1,this.replaceAsk++,this.unit="m3",this.dlg=e}begin(e){this.form=this.detail&&new te(e,N(this.detail)),this.formOf=this.detail,this.refused=!1}set(e){this.form?.set(e),this.requestUpdate()}takeIn(){const[e,s]=[this.form,this.detail];return!e||!s||this.dlg!=="rename"&&this.dlg!=="place"||s===this.formOf?!1:(e.moved(N(s)),this.formOf=s,this.refused=!0,this.requestUpdate(),e.theirs.length+e.both.length>0)}get asked(){return!!this.form?.both.length}conflict(){return this.form?r`<div class="wide">${se(this.form,{label:e=>e==="name"?t("meterName"):e==="kind"?t("meterKind"):t("placeField"),value:(e,s)=>e==="name"?s.name:e==="kind"?k(s.kind):this.places&&J(s.place,this.places)||t("placeNone"),disabled:this.busy,refused:this.refused,chosen:()=>this.requestUpdate()})}</div>`:o}openPlace(){this.begin(ye),this.actionError="",this.dlg="place",f.places().then(e=>this.places=e,e=>{this.dlg==="place"&&(this.actionError=_(e))})}save(){const e=this.detail;if(e){if(this.dlg==="place"){const[s,i,a]=[this.places,this.form,this.formOf];return!s||!i||!a||this.asked?void 0:i.changed.length?void this.act(()=>f.patchMeter(a,Y(i.draft.place,s)),()=>{this.dlg="",this.refresh()}):void(this.dlg="")}if(this.dlg==="rename"){const[s,i]=[this.form,this.formOf];if(!s||!i||this.asked)return;const{changed:a,draft:l}=s;if(!l.name.trim())return void(this.actionError=t("nameRequired"));if(!a.length)return void(this.dlg="");this.act(()=>f.patchMeter(i,{...a.includes("name")?{display_name:l.name.trim()}:{},...a.includes("kind")?{kind:l.kind}:{}}),()=>{this.dlg="",this.refresh()})}else if(this.dlg==="replace"){const s=Number(this.f1.trim().replace(",",".")),i=Number(this.f2.trim().replace(",","."));if(this.f1.trim()===""||!Number.isFinite(s)||s<0||this.f2.trim()===""||!Number.isFinite(i)||i<0)return void(this.actionError=t("replaceBad"));const a={old_final_reading_l:s*1e3,new_start_reading_l:i*1e3},l=this.replacePv,n=this.replaceAsk;if(!l)return void this.act(()=>f.previewReplace(e,a),d=>n===this.replaceAsk&&(this.replacePv=d));if(l.needs_confirm&&!this.replaceOk)return void(this.actionError=t("replaceConfirmNeeded"));this.act(()=>f.replaceMeter(e,{...a,note:this.f3.trim()||void 0,confirm:l.needs_confirm&&this.replaceOk,seen:l.warnings.map(d=>d.code)}).catch(d=>{const m=d instanceof z&&d.code==="replacement_needs_confirm"?d.body.details?.preview:void 0;throw m&&this.isOn(e)&&n===this.replaceAsk&&(this.replacePv=m,this.replaceOk=!1),d}),()=>{this.dlg="",this.load()})}else if(this.dlg==="reading"){const s=this.f2.trim().replace(",","."),i=le(this.f1,g());if(!s||!Number.isFinite(Number(s))||Number(s)<0||!i)return void(this.actionError=t("replaceBad"));const a={read_at:i.toISOString(),value:s,unit:this.unit,note:this.f3.trim()||void 0},l=this.readingUse?.litres;let n=null,d="";this.act(async()=>{const m=(await f.addManual(e.id,{...a,dry_run:!0})).use;if(ue(m)&&m.litres!==l)return void(n=m);const x=await f.addManual(e.id,a);x.effect==="record"&&x.explain!==!1&&(d=ae(x.reason))},()=>{if(n){this.readingUse=n,this.updateComplete.then(()=>ie(this,"[data-meter-reading-dialog] [data-dialog-save]"));return}if(d)return this.readAgain(),void(this.readingKept=d);this.dlg="",this.back.confirm(()=>this.flash(t("readingSaved"))),this.fire("reading-saved")})}else this.dlg==="remove"&&this.act(()=>f.retireMeter(e),()=>{this.dlg="",this.fire("close")})}}renderAlerts(){if(!this.alerts.length)return this.listsStale?r`<div class="mut" data-lists-stale>${t("staleList")}</div>`:o;const e=new Date,s=g();return r`<h3 class="sec">${t("openAlerts")}</h3>${this.listsStale?r`<div class="mut" data-lists-stale>${t("staleList")}</div>`:o}
      <div class="list" data-open-alerts>${this.alerts.map(i=>r`<div class="li" data-alert=${i.id}>
        <div class="grow"><div class="t1">${C(i.kind)} · ${T(i)}</div><div class="t2 wrap">${t("colSince")} <span class="num">${ne(i.opened_at,e,s)}</span>${i.snoozed_until?r` · ${t("snoozedUntil",{t:oe(i.snoozed_until,e,s)})}`:o}</div></div>
        ${this.canAck?r`<span class="acts">${i.can_ack?r`<sw-button variant="primary" size="sm" data-ack ?disabled=${this.busy} @click=${()=>this.ack(i)}>${t("ack")}</sw-button>`:o}
          ${i.can_snooze?r`<water-snooze .settings=${this.snooze} ?disabled=${this.busy} @snooze=${a=>this.doSnooze(i,a.detail.minutes)}></water-snooze>`:o}</span>`:o}
      </div>`)}</div>`}renderReadings(){return this.canManage?r`<div class="row"><h3 class="sec">${t("readings")}</h3><span class="sp"></span><sw-button size="sm" data-reading @click=${()=>this.openDlg("reading")}>${t("manualReading")}</sw-button></div>
      ${this.readings.length?r`<div class="list" data-readings>${this.readings.slice(0,5).map(e=>r`<div class="li"><div class="grow"><div class="t1"><span class="num">${p(e.litres)}</span> ${t("m3")}</div>
            <div class="t2">${w(e.read_at,g())} · ${e.voided_at?t("readingVoided"):e.effect_reason.startsWith("replacement_")?t("effFinal"):e.effect==="allocation"?t("effAllocation"):t("effRecorded")}${e.note?` · ${e.note}`:""}</div></div>
            ${e.voided_at?o:r`<sw-button variant="ghost" size="sm" data-undo-reading ?disabled=${this.busy} @click=${()=>void this.act(()=>f.undoManual(this.meterId,e.id),()=>void this.readAgain())}>${t("readingUndo")}</sw-button>`}</div>`)}</div>`:r`<div class="mut">${t("noReadings")}</div>`}`:o}renderBody(e){const s=R(e.id,this.alerts),i=K(e),a=this.rules?`${this.rules.night_from}-${this.rules.night_to}`:"",l=e.rules&&Object.keys(e.rules).length>0;return r`<div class="body" data-meter-card=${e.id}>
      <div class="row">${B(e,s)}</div>
      ${this.notice?r`<div class="notice" role="status">${this.notice}</div>`:o}${this.back.note()}
      <dl class="kv">
        <dt>${e.place?t("fPlace"):t("fArea")}</dt><dd data-meter-spot>${O(e).name??"-"}${e.floor_name?` · ${e.floor_name}`:""}</dd>
        ${e.place&&e.area_name?r`<dt>${t("fArea")}</dt><dd data-meter-area>${e.area_name}</dd>`:o}
        <dt>${t("fReading")}</dt><dd><span class="num">${p(e.value_l)}</span> <span class="mut">${t("m3")}</span></dd>
        <dt>${t("fLast")}</dt><dd><span class="num">${w(e.last_report_at,g())}</span></dd>
        ${e.held?.until&&Date.parse(e.held.until)>Date.now()?r`<dt>${t("fWaits")}</dt><dd data-meter-waits>${t("fWaitsUntil",{t:w(e.held.until,g())})}</dd>`:o}
        <dt>${t("fUnit")}</dt><dd>${t("fUnitValue")}</dd>
        <dt>${t("limit")}</dt><dd data-meter-limit-now><span class="num">${e.max_flow_lph.toLocaleString("en-US")}</span> ${t("lph")}</dd>
        <dt>${t("fKind")}</dt><dd>${k(e.kind)}</dd>
        <dt>${t("fNight")}</dt><dd>${i?t("fNightOff"):this.nightLate?q(this.nightLate):this.night===null||this.night===void 0?"-":r`<span class="num ${s==="leak"?"bad":""}">${F(this.night)}</span> ${t("lph")}`}</dd>
        <dt>${t("fRules")}</dt><dd data-meter-rules>${this.rules?l?t("fRulesOwn",{w:a}):t("fRulesDefault",{w:a}):t("fRulesUnknown")}</dd>
      </dl>
      <div class="row"><h3 class="sec">${t("usage")}</h3><span class="sp"></span>
        ${this.rangeSeg(t("range"),n=>t(P[n]))}</div>
      ${this.chartError?r`<div class="alert err" role="alert">${t("chartError")}</div>`:W(this.bars,t("chartAria",{r:t(P[this.range])}),this.range==="hours"?n=>String(Math.round(n)):n=>n.toFixed(n<10?2:1))}
      ${this.chartError?o:Z(this.gaps,e.state==="not_reporting"&&e.last_report_at?w(e.last_report_at,g()):null)}
      ${this.range==="hours"?r`<div class="mut" data-night-note>${this.rules?t("nightNote",{w:a}):t("nightNoteNoWindow")}</div>`:o}
      ${this.renderAlerts()}
      <h3 class="sec">${t("epochs")}</h3>
      <div class="list" data-epochs>${e.epochs.map(n=>r`<div class="li"><div class="grow"><div class="t1">${L[n.reason]?t(L[n.reason]):n.reason} · <span class="num">${A(n.started_at)}</span></div>
        <div class="t2 wrap">${t("epochStart")} <span class="num">${p(n.start_reading_l)}</span>${n.ended_at?r` · ${t("epochUntil")} <span class="num">${A(n.ended_at)}</span>`:""}${n.note?` · ${n.note}`:""}</div></div>${n.ended_at?o:r`<span class="chip c-acc nodot">${t("epochActive")}</span>`}</div>`)}</div>
      ${this.renderReadings()}
      ${this.actionError&&!this.dlg?r`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>`:o}
      ${this.canManage?this.actionsRow({rename:t("rename"),limit:t("limit"),place:t("fPlace"),replace:t("replace"),pause:e.status==="paused"?t("resume"):t("pause"),remove:t("remove"),pauseDisabled:this.busy||e.status==="retired",onRename:()=>this.openDlg("rename"),onLimit:()=>this.dlg="limit",onPlace:()=>this.openPlace(),onReplace:()=>this.openDlg("replace"),onPause:()=>void this.act(()=>f.patchMeter(e,{status:e.status==="paused"?"active":"paused"}),()=>void this.load()),onRemove:()=>this.openDlg("remove")}):o}
    </div>`}replaceInput(e){e(),this.replacePv=null,this.replaceOk=!1,this.replaceAsk++}startProposal(){const e=this.detail?.new_meter_l;return e==null||this.f2.trim()?o:r`<div class="wide"><sw-button size="sm" data-replace-proposal @click=${()=>this.replaceInput(()=>this.f2=String(e/1e3))}>${t("replaceProposal",{v:p(e)})}</sw-button></div>`}startJump(e){return(e.added_l??0)<0?t("replaceStartAbove",{shown:p(e.shown_l),start:p(e.reading_l)}):t("replaceStartBelow",{shown:p(e.shown_l),start:p(e.reading_l),v:p(e.added_l)})}finalLeftOut(e){return e?.not_counted_l==null?t("replaceNotCounted"):e.possible_l==null?t("replaceLeftOut"):`${t("replaceLeftOut")} ${t("replaceRaiseLimit")}`}typeReading(e){e(),this.readingUse=null}useNote(){const e=this.readingUse;return this.readingKept?r`<div class="alert info wide" role="status" data-reading-kept><div>${this.readingKept}</div></div>`:e?r`<div class="alert warn wide" role="status">${me(e)}</div>`:o}replacePreview(){const e=this.replacePv;if(!e)return o;const s=e.final,i=s?s.effect==="allocation"?t("replacePreviewAdd",{v:p(s.added_l),from:w(s.from,g())}):s.reason==="below_counter"?t("replacePreviewBelow",{v:p(s.last_reading_l)}):s.not_counted_l==null?t("replacePreviewKept"):s.possible_l==null?t("replacePreviewUnclear",{v:p(s.not_counted_l)}):t("replacePreviewOver",{v:p(s.not_counted_l),from:w(s.from,g()),most:p(s.possible_l)}):t("replacePreviewNone");return r`<div class="alert ${e.needs_confirm?"warn":"info"} wide" role="status" data-replace-preview=${e.needs_confirm?"confirm":"ok"}>
      <div>
        <div data-replace-preview-main>${i}</div>
        ${e.start.old_meter_shown?r`<div data-replace-old-shown>${t("replaceOldShown")}</div>`:o}
        ${s?.typical_daily_l!=null?r`<div class="mut" data-replace-typical>${t("replaceTypical",{v:p(s.typical_daily_l),e:p(s.expected_l)})}</div>`:o}
        ${e.warnings.map(a=>r`<div data-replace-warning=${a.code}><b>${a.code==="outlier"?t("replaceOutlier"):a.code==="start_jump"?this.startJump(e.start):a.code==="final_not_counted"?this.finalLeftOut(s):t("replaceResetSeen",{at:w(a.at,g())})}</b></div>`)}
        ${e.needs_confirm?r`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${t("replaceConfirm")} @change=${a=>{this.replaceOk=U(a),this.actionError=""}}></sw-checkbox>`:o}
        ${s?.effect==="allocation"?r`<div class="mut" data-replace-undo>${t("replaceUndoNote",{h:e.undo_window_hours})}</div>`:o}
      </div>
    </div>`}field(e,s,i,a,l={}){return r`<sw-field class="fld ${l.wide?"wide":""}" label=${s} unit=${l.suffix??""}><input id=${e} ?disabled=${!!l.off} type=${l.type??"text"} inputmode=${l.type?"text":"decimal"} .value=${i} @input=${n=>a(n.target.value)} /></sw-field>`}renderDialogs(){const e=this.actionError&&this.dlg?r`<div class="alert err wide" role="alert" ${pe(this.actionError)}>${this.actionError}</div>`:o,s=(a,l=!1,n=!1)=>r`<sw-button slot="footer" variant=${l?"danger":"primary"} data-dialog-save ?disabled=${this.busy||n} @click=${()=>this.save()}>${a}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${t("cancel")}</sw-button>`,i=this.detail;return r`
      ${this.dlg==="limit"&&i?r`<elec-limit-dialog medium="water" .value=${i.max_flow_lph} .save=${a=>this.setLimit(a)} @close=${()=>this.dlg=""} @saved=${()=>this.saved(i)}></elec-limit-dialog>`:o}
      <sw-dialog ?open=${this.dlg==="remove"} heading=${t("removeTitle")} subheading=${i?this.titles(i).heading:""} data-meter-remove-dialog @close=${()=>this.dlg=""}>
        <div>${t("removeBody")}</div>${e}${s(t("remove"),!0)}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="rename"} heading=${t("renameTitle")} data-meter-rename-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wrn",t("meterName"),this.form?.draft.name??"",a=>this.set({name:a}),{type:"text",wide:!0,off:this.busy})}
          <sw-field class="fld wide" label=${t("meterKind")}><select id="wkd" ?disabled=${this.busy} @change=${a=>this.set({kind:a.target.value})}>${j.map(a=>r`<option value=${a} .selected=${a===this.form?.draft.kind}>${k(a)}</option>`)}</select></sw-field>${this.conflict()}${e}</div>
        ${s(t("save"),!1,this.asked)}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="place"} heading=${t("placeTitle")} data-meter-place-dialog @close=${()=>this.dlg=""}>
        <div class="form"><sw-field class="fld wide" label=${t("placeField")}>
          <select id="wpl" data-place-select ?disabled=${this.busy||!this.places?.floors.length} @change=${a=>this.set({place:a.target.value})}>
            <option value="" .selected=${!this.form?.draft.place}>${this.places?t("placeNone"):t("loading")}</option>
            ${this.places?Q(this.places).map(a=>r`<optgroup label=${a.label}>${a.options.map(l=>r`<option value=${l.key} .selected=${l.key===this.form?.draft.place}>${l.label}</option>`)}</optgroup>`):o}</select></sw-field>
          <elec-place-gap class="wide" .places=${this.places} back=${t("placeBack")}></elec-place-gap>
          ${this.places?.units.length?r`<div class="mut wide">${t("placeShared")}</div>`:o}${this.conflict()}${e}</div>
        <sw-button slot="footer" variant="primary" data-place-save ?disabled=${this.busy||!this.places||this.asked} @click=${()=>this.save()}>${t("save")}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${t("cancel")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="replace"} heading=${t("replace")} data-meter-replace-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wfr",t("replaceFinal"),this.f1,a=>this.replaceInput(()=>this.f1=a),{suffix:t("m3")})}${this.field("wsr",t("replaceStart"),this.f2,a=>this.replaceInput(()=>this.f2=a),{suffix:t("m3")})}${this.startProposal()}
          ${this.field("wnt",t("replaceNote"),this.f3,a=>this.f3=a,{type:"text",wide:!0})}${this.replacePreview()}${e}</div>
        <sw-button slot="footer" variant="primary" data-dialog-save ?disabled=${this.busy||!!this.replacePv?.needs_confirm&&!this.replaceOk} @click=${()=>this.save()}>${this.replacePv?t("replaceGo"):t("replaceCheck")}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${t("cancel")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="reading"} heading=${t("manualReading")} data-meter-reading-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wra",t("readingAt"),this.f1,a=>this.typeReading(()=>this.f1=a),{type:"datetime-local",wide:!0})}
          ${this.field("wrv",t("readingValue"),this.f2,a=>this.typeReading(()=>this.f2=a))}
          <sw-field class="fld" label=${t("fUnit")}><select id="wru" @change=${a=>this.typeReading(()=>this.unit=a.target.value)}><option value="m3" .selected=${this.unit==="m3"}>${t("m3")}</option><option value="L" .selected=${this.unit==="L"}>${t("litre")}</option></select></sw-field>
          ${this.field("wrn2",t("readingNote"),this.f3,a=>this.f3=a,{type:"text",wide:!0})}${this.useNote()}${e}</div>
        ${this.readingKept?r`<sw-button slot="footer" data-kept-close @click=${()=>this.dlg=""}>${t("close")}</sw-button>`:s(this.readingUse?t("readingRight"):t("save"))}
      </sw-dialog>`}};c.styles=[ge,ee];h([y({type:Boolean})],c.prototype,"canAck",2);h([y()],c.prototype,"readingAt",2);h([y({attribute:!1})],c.prototype,"rules",2);h([y({attribute:!1})],c.prototype,"snooze",2);h([y({attribute:!1})],c.prototype,"night",2);h([y({attribute:!1})],c.prototype,"nightLate",2);h([u()],c.prototype,"bars",2);h([u()],c.prototype,"gaps",2);h([u()],c.prototype,"alerts",2);h([u()],c.prototype,"readings",2);h([u()],c.prototype,"f1",2);h([u()],c.prototype,"f2",2);h([u()],c.prototype,"f3",2);h([u()],c.prototype,"replacePv",2);h([u()],c.prototype,"readingUse",2);h([u()],c.prototype,"replaceOk",2);h([u()],c.prototype,"readingKept",2);h([u()],c.prototype,"listsStale",2);h([u()],c.prototype,"unit",2);h([u()],c.prototype,"places",2);c=h([D("water-meter-card")],c);const De=Object.freeze(Object.defineProperty({__proto__:null,get WaterMeterCard(){return c}},Symbol.toStringTag,{value:"Module"}));export{Ue as a,ue as b,me as c,De as m,ge as w};
