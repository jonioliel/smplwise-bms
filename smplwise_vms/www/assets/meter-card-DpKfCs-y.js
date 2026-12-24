import{n as P,iq as S,lk as g,c as y,z as N,A as o,b as l,hm as I,E as $,o as m,q as L}from"./index-48_l-fRi.js";import{w as h,k,a as t,b as R,z as _,s as D,c as M,f as C,e as T,d as q,g as j,h as B,m as p,i as x,n as U,j as K,l as W,o as F,M as V}from"./ui-BSuoX3MB.js";import{f as O}from"./format-Eb6WLxLB.js";import{M as G,s as H,m as J}from"./meter-card-base-Bf-Dj4uT.js";import{e as Y}from"./styles-CmA_4F04.js";import{T as Z}from"./toast-controller-BPX0Tkjm.js";const Q=P`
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
`,X=[Y,Q],ce=P`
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
`;var ee=Object.defineProperty,te=Object.getOwnPropertyDescriptor,c=(e,s,i,a)=>{for(var n=a>1?void 0:a?te(s,i):s,r=e.length-1,f;r>=0;r--)(f=e[r])&&(n=(a?f(s,i,n):f(n))||n);return a&&n&&ee(s,i,n),n};const A={hours:"r24h",days:"r30d",months:"r12m"},E={first:"reasonFirst",replaced:"reasonReplaced",source_changed:"reasonSource"},se=e=>String(e).padStart(2,"0"),ae=(e,s)=>{const[i,a]=s.night_from.split(":").map(Number),[n,r]=s.night_to.split(":").map(Number),f=i*60+a,b=n*60+r;return f<=b?e>=f&&e<b:e>=f||e<b};let d=class extends G{constructor(){super("hours"),this.canAck=!1,this.readingAt="",this.rules=null,this.snooze=null,this.night=void 0,this.bars=[],this.alerts=[],this.readings=[],this.toaster=new Z(this,{ms:4e3}),this.f1="",this.f2="",this.f3="",this.replacePv=null,this.replaceOk=!1,this.listsStale=!1,this.unit="m3",this.kind="",this.alertsSeq=0,this.readingsSeq=0}get notice(){return this.toaster.text}updated(e){this.readingAt&&e.get("dlg")==="reading"&&!this.dlg&&this.fire("close")}fetchDetail(){return h.meter(this.meterId)}async afterLoad(e){this.canManage&&this.loadReadings(),this.readingAt&&this.canManage&&this.openDlg("reading"),await this.loadAlerts(),e()&&this.loadSeries()}titles(e){return{heading:e.display_name??"",subheading:[k(e.kind),S(e).name,e.floor_name].filter(Boolean).join(" · ")}}texts(){return{loadError:t("cardLoadError"),retry:t("retry")}}async loadAlerts(){const e=++this.alertsSeq,s=this.meterId;let i;try{i=(await h.events("open",s)).items}catch{e===this.alertsSeq&&s===this.meterId&&(this.listsStale=!0);return}e!==this.alertsSeq||s!==this.meterId||(this.alerts=i,this.listsStale=!1)}async loadReadings(){const e=++this.readingsSeq,s=this.meterId;let i;try{i=await h.manualReadings(s)}catch{e===this.readingsSeq&&s===this.meterId&&(this.listsStale=!0);return}e!==this.readingsSeq||s!==this.meterId||(this.readings=i,this.listsStale=!1)}async fetchSeries(e,s,i,a){const n=await h.series(this.meterId,s,i,a),r=g();return()=>{const f=R(this.meterId,this.alerts)==="leak",b=this.rules;if(e==="hours")this.bars=n.map(v=>{const w=_(new Date(v.start),r),u=b?ae(w.h*60+w.mi,b):!1;return{label:se(w.h),value:v.litres??0,win:u,leak:u&&f}});else if(e==="days")this.bars=n.map(v=>({label:String(_(new Date(v.start),r).d),value:(v.litres??0)/1e3}));else{const v=new Map;for(const w of n){const u=_(new Date(w.start),r),z=`${u.mo}/${String(u.y).slice(2)}`;v.set(z,(v.get(z)??0)+(w.litres??0)/1e3)}this.bars=[...v.entries()].map(([w,u])=>({label:w,value:u}))}}}flash(e){this.toaster.show(e)}async act(e,s){if(this.busy)return;const i={id:this.meterId};this.busy=!0,this.actionError="";try{const a=await e();this.isOn(i)&&s?.(a),this.fire("changed")}catch(a){if(!this.isOn(i))return;this.actionError=a instanceof y&&a.code==="revision_conflict"?t("conflict"):N(a),a instanceof y&&a.code==="revision_conflict"&&await this.refresh()}finally{this.busy=!1}}ack(e){this.act(()=>h.ack(e.id),()=>{this.flash(t("acked")),this.loadAlerts()})}doSnooze(e,s){const i=this.snooze&&s!==null?s:void 0;this.act(()=>h.snooze(e.id,i),a=>{this.flash(D(a,i,new Date,g())),this.loadAlerts()})}async setLimit(e){const s=this.detail;return s?H(s,async()=>this.show(await h.meter(s.id)),i=>i.max_flow_lph,i=>h.patchMeter(i,{max_flow_lph:e})):null}openDlg(e){const s=this.detail;this.actionError="",this.f1=e==="rename"?s?.display_name??"":e==="replace"?s?.value_l!=null?String(s.value_l/1e3):"":e==="reading"?M(this.readingAt?new Date(this.readingAt):new Date,g()):"",this.f2="",this.f3="",this.replacePv=null,this.replaceOk=!1,this.kind=s?.kind??"other",this.unit="m3",this.dlg=e}save(){const e=this.detail;if(e)if(this.dlg==="rename"){const s=this.f1.trim();if(!s)return void(this.actionError=t("nameRequired"));this.act(()=>h.patchMeter(e,{display_name:s,...this.kind!==e.kind?{kind:this.kind}:{}}),()=>{this.dlg="",this.refresh()})}else if(this.dlg==="replace"){const s=Number(this.f1.trim().replace(",",".")),i=Number(this.f2.trim().replace(",","."));if(this.f1.trim()===""||!Number.isFinite(s)||s<0||this.f2.trim()===""||!Number.isFinite(i)||i<0)return void(this.actionError=t("replaceBad"));const a={old_final_reading_l:s*1e3,new_start_reading_l:i*1e3},n=this.replacePv;if(!n)return void this.act(()=>h.previewReplace(e,a),r=>this.replacePv=r);if(n.needs_confirm&&!this.replaceOk)return void(this.actionError=t("replaceConfirmNeeded"));this.act(()=>h.replaceMeter(e,{...a,note:this.f3.trim()||void 0,confirm:n.needs_confirm&&this.replaceOk}).catch(r=>{const f=r instanceof y&&r.code==="replacement_needs_confirm"?r.body.details?.preview:void 0;throw f&&this.isOn(e)&&(this.replacePv=f,this.replaceOk=!1),r}),()=>{this.dlg="",this.load()})}else if(this.dlg==="reading"){const s=this.f2.trim().replace(",","."),i=C(this.f1,g());if(!s||!Number.isFinite(Number(s))||Number(s)<0||!i)return void(this.actionError=t("replaceBad"));this.act(()=>h.addManual(e.id,{read_at:i.toISOString(),value:s,unit:this.unit,note:this.f3.trim()||void 0}),()=>{this.dlg="",this.flash(t("readingSaved")),this.fire("reading-saved"),this.loadReadings(),this.refresh()})}else this.dlg==="remove"&&this.act(()=>h.retireMeter(e),()=>{this.dlg="",this.fire("close")})}renderAlerts(){if(!this.alerts.length)return this.listsStale?l`<div class="mut" data-lists-stale>${t("staleList")}</div>`:o;const e=new Date,s=g();return l`<h3 class="sec">${t("openAlerts")}</h3>${this.listsStale?l`<div class="mut" data-lists-stale>${t("staleList")}</div>`:o}
      <div class="list" data-open-alerts>${this.alerts.map(i=>l`<div class="li" data-alert=${i.id}>
        <div class="grow"><div class="t1">${T(i.kind)} · ${q(i)}</div><div class="t2 wrap">${t("colSince")} <span class="num">${j(i.opened_at,e,s)}</span>${i.snoozed_until?l` · ${t("snoozedUntil",{t:B(i.snoozed_until,e,s)})}`:o}</div></div>
        ${this.canAck?l`<span class="acts">${i.can_ack?l`<sw-button variant="primary" size="sm" data-ack ?disabled=${this.busy} @click=${()=>this.ack(i)}>${t("ack")}</sw-button>`:o}
          ${i.can_snooze?l`<water-snooze .settings=${this.snooze} ?disabled=${this.busy} @snooze=${a=>this.doSnooze(i,a.detail.minutes)}></water-snooze>`:o}</span>`:o}
      </div>`)}</div>`}renderReadings(){return this.canManage?l`<div class="row"><h3 class="sec">${t("readings")}</h3><span class="sp"></span><sw-button size="sm" data-reading @click=${()=>this.openDlg("reading")}>${t("manualReading")}</sw-button></div>
      ${this.readings.length?l`<div class="list" data-readings>${this.readings.slice(0,5).map(e=>l`<div class="li"><div class="grow"><div class="t1"><span class="num">${p(e.litres)}</span> ${t("m3")}</div>
            <div class="t2">${x(e.read_at,g())} · ${e.voided_at?t("readingVoided"):e.effect_reason==="replacement_final"||e.effect_reason==="replacement_kept"?t("effFinal"):e.effect==="allocation"?t("effAllocation"):t("effRecorded")}${e.note?` · ${e.note}`:""}</div></div>
            ${e.voided_at?o:l`<sw-button variant="ghost" size="sm" data-undo-reading ?disabled=${this.busy} @click=${()=>void this.act(()=>h.undoManual(this.meterId,e.id),()=>{this.loadReadings(),this.refresh()})}>${t("readingUndo")}</sw-button>`}</div>`)}</div>`:l`<div class="mut">${t("noReadings")}</div>`}`:o}renderBody(e){const s=R(e.id,this.alerts),i=U(e),a=this.rules?`${this.rules.night_from}-${this.rules.night_to}`:"",n=e.rules&&Object.keys(e.rules).length>0;return l`<div class="body" data-meter-card=${e.id}>
      <div class="row">${K(e,s)}</div>
      ${this.notice?l`<div class="notice" role="status">${this.notice}</div>`:o}
      <dl class="kv">
        <dt>${e.place?t("fPlace"):t("fArea")}</dt><dd data-meter-spot>${S(e).name??"-"}${e.floor_name?` · ${e.floor_name}`:""}</dd>
        ${e.place&&e.area_name?l`<dt>${t("fArea")}</dt><dd data-meter-area>${e.area_name}</dd>`:o}
        <dt>${t("fReading")}</dt><dd><span class="num">${p(e.value_l)}</span> <span class="mut">${t("m3")}</span></dd>
        <dt>${t("fLast")}</dt><dd><span class="num">${x(e.last_report_at,g())}</span></dd>
        <dt>${t("fUnit")}</dt><dd>${t("fUnitValue")}</dd>
        <dt>${t("limit")}</dt><dd data-meter-limit-now><span class="num">${e.max_flow_lph.toLocaleString("en-US")}</span> ${t("lph")}</dd>
        <dt>${t("fKind")}</dt><dd>${k(e.kind)}</dd>
        <dt>${t("fNight")}</dt><dd>${i?t("fNightOff"):this.night===null||this.night===void 0?"-":l`<span class="num ${s==="leak"?"bad":""}">${W(this.night)}</span> ${t("lph")}`}</dd>
        <dt>${t("fRules")}</dt><dd data-meter-rules>${this.rules?n?t("fRulesOwn",{w:a}):t("fRulesDefault",{w:a}):t("fRulesUnknown")}</dd>
      </dl>
      <div class="row"><h3 class="sec">${t("usage")}</h3><span class="sp"></span>
        ${this.rangeSeg(t("range"),r=>t(A[r]))}</div>
      ${this.chartError?l`<div class="alert err" role="alert">${t("chartError")}</div>`:F(this.bars,t("chartAria",{r:t(A[this.range])}),this.range==="hours"?r=>String(Math.round(r)):r=>r.toFixed(r<10?2:1))}
      ${this.range==="hours"?l`<div class="mut" data-night-note>${this.rules?t("nightNote",{w:a}):t("nightNoteNoWindow")}</div>`:o}
      ${this.renderAlerts()}
      <h3 class="sec">${t("epochs")}</h3>
      <div class="list" data-epochs>${e.epochs.map(r=>l`<div class="li"><div class="grow"><div class="t1">${E[r.reason]?t(E[r.reason]):r.reason} · <span class="num">${O(r.started_at)}</span></div>
        <div class="t2 wrap">${t("epochStart")} <span class="num">${p(r.start_reading_l)}</span>${r.ended_at?l` · ${t("epochUntil")} <span class="num">${O(r.ended_at)}</span>`:""}${r.note?` · ${r.note}`:""}</div></div>${r.ended_at?o:l`<span class="chip c-acc nodot">${t("epochActive")}</span>`}</div>`)}</div>
      ${this.renderReadings()}
      ${this.actionError&&!this.dlg?l`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>`:o}
      ${this.canManage?this.actionsRow({rename:t("rename"),limit:t("limit"),replace:t("replace"),pause:e.status==="paused"?t("resume"):t("pause"),remove:t("remove"),pauseDisabled:this.busy||e.status==="retired",onRename:()=>this.openDlg("rename"),onLimit:()=>this.dlg="limit",onReplace:()=>this.openDlg("replace"),onPause:()=>void this.act(()=>h.patchMeter(e,{status:e.status==="paused"?"active":"paused"}),()=>void this.load()),onRemove:()=>this.openDlg("remove")}):o}
    </div>`}replaceInput(e){e(),this.replacePv=null,this.replaceOk=!1}startProposal(){const e=this.detail?.new_meter_l;return e==null||this.f2.trim()?o:l`<div class="wide"><sw-button size="sm" data-replace-proposal @click=${()=>this.replaceInput(()=>this.f2=String(e/1e3))}>${t("replaceProposal",{v:p(e)})}</sw-button></div>`}startJump(e){return(e.added_l??0)<0?t("replaceStartAbove",{shown:p(e.shown_l),start:p(e.reading_l)}):t("replaceStartBelow",{shown:p(e.shown_l),start:p(e.reading_l),v:p(e.added_l)})}replacePreview(){const e=this.replacePv;if(!e)return o;const s=e.final,i=s?s.effect==="allocation"?t("replacePreviewAdd",{v:p(s.added_l),from:x(s.from,g())}):s.reason==="below_counter"?t("replacePreviewBelow",{v:p(s.last_reading_l)}):t("replacePreviewKept"):t("replacePreviewNone");return l`<div class="alert ${e.needs_confirm?"warn":"info"} wide" role="status" data-replace-preview=${e.needs_confirm?"confirm":"ok"}>
      <div>
        <div data-replace-preview-main>${i}</div>
        ${e.start.old_meter_shown?l`<div data-replace-old-shown>${t("replaceOldShown")}</div>`:o}
        ${s?.typical_daily_l!=null?l`<div class="mut" data-replace-typical>${t("replaceTypical",{v:p(s.typical_daily_l),e:p(s.expected_l)})}</div>`:o}
        ${e.warnings.map(a=>l`<div data-replace-warning=${a.code}><b>${a.code==="outlier"?t("replaceOutlier"):a.code==="start_jump"?this.startJump(e.start):t("replaceResetSeen",{at:x(a.at,g())})}</b></div>`)}
        ${e.needs_confirm?l`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${t("replaceConfirm")} @change=${a=>{this.replaceOk=I(a),this.actionError=""}}></sw-checkbox>`:o}
        ${s?.effect==="allocation"?l`<div class="mut" data-replace-undo>${t("replaceUndoNote",{h:e.undo_window_hours})}</div>`:o}
      </div>
    </div>`}field(e,s,i,a,n={}){return l`<sw-field class="fld ${n.wide?"wide":""}" label=${s} unit=${n.suffix??""}><input id=${e} type=${n.type??"text"} inputmode=${n.type?"text":"decimal"} .value=${i} @input=${r=>a(r.target.value)} /></sw-field>`}renderDialogs(){const e=this.actionError&&this.dlg?l`<div class="alert err wide" role="alert">${this.actionError}</div>`:o,s=(a,n=!1)=>l`<sw-button slot="footer" variant=${n?"danger":"primary"} data-dialog-save ?disabled=${this.busy} @click=${()=>this.save()}>${a}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${t("cancel")}</sw-button>`,i=this.detail;return l`
      ${this.dlg==="limit"&&i?l`<elec-limit-dialog medium="water" .value=${i.max_flow_lph} .save=${a=>this.setLimit(a)} @close=${()=>this.dlg=""} @saved=${()=>this.saved(i)}></elec-limit-dialog>`:o}
      <sw-dialog ?open=${this.dlg==="remove"} heading=${t("removeTitle")} subheading=${i?this.titles(i).heading:""} data-meter-remove-dialog @close=${()=>this.dlg=""}>
        <div>${t("removeBody")}</div>${e}${s(t("remove"),!0)}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="rename"} heading=${t("renameTitle")} data-meter-rename-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wrn",t("meterName"),this.f1,a=>this.f1=a,{type:"text",wide:!0})}
          <sw-field class="fld wide" label=${t("meterKind")}><select id="wkd" @change=${a=>this.kind=a.target.value}>${V.map(a=>l`<option value=${a} ?selected=${a===this.kind}>${k(a)}</option>`)}</select></sw-field>${e}</div>
        ${s(t("save"))}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="replace"} heading=${t("replace")} data-meter-replace-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wfr",t("replaceFinal"),this.f1,a=>this.replaceInput(()=>this.f1=a),{suffix:t("m3")})}${this.field("wsr",t("replaceStart"),this.f2,a=>this.replaceInput(()=>this.f2=a),{suffix:t("m3")})}${this.startProposal()}
          ${this.field("wnt",t("replaceNote"),this.f3,a=>this.f3=a,{type:"text",wide:!0})}${this.replacePreview()}${e}</div>
        <sw-button slot="footer" variant="primary" data-dialog-save ?disabled=${this.busy||!!this.replacePv?.needs_confirm&&!this.replaceOk} @click=${()=>this.save()}>${this.replacePv?t("replaceGo"):t("replaceCheck")}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${t("cancel")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="reading"} heading=${t("manualReading")} data-meter-reading-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wra",t("readingAt"),this.f1,a=>this.f1=a,{type:"datetime-local",wide:!0})}
          ${this.field("wrv",t("readingValue"),this.f2,a=>this.f2=a)}
          <sw-field class="fld" label=${t("fUnit")}><select id="wru" @change=${a=>this.unit=a.target.value}><option value="m3" ?selected=${this.unit==="m3"}>${t("m3")}</option><option value="L" ?selected=${this.unit==="L"}>${t("litre")}</option></select></sw-field>
          ${this.field("wrn2",t("readingNote"),this.f3,a=>this.f3=a,{type:"text",wide:!0})}${e}</div>
        ${s(t("save"))}
      </sw-dialog>`}};d.styles=[X,J];c([$({type:Boolean})],d.prototype,"canAck",2);c([$()],d.prototype,"readingAt",2);c([$({attribute:!1})],d.prototype,"rules",2);c([$({attribute:!1})],d.prototype,"snooze",2);c([$({attribute:!1})],d.prototype,"night",2);c([m()],d.prototype,"bars",2);c([m()],d.prototype,"alerts",2);c([m()],d.prototype,"readings",2);c([m()],d.prototype,"f1",2);c([m()],d.prototype,"f2",2);c([m()],d.prototype,"f3",2);c([m()],d.prototype,"replacePv",2);c([m()],d.prototype,"replaceOk",2);c([m()],d.prototype,"listsStale",2);c([m()],d.prototype,"unit",2);c([m()],d.prototype,"kind",2);d=c([L("water-meter-card")],d);const he=Object.freeze(Object.defineProperty({__proto__:null,get WaterMeterCard(){return d}},Symbol.toStringTag,{value:"Module"}));export{ce as a,he as m,X as w};
