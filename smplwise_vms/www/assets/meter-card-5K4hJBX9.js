import{n as O,lf as g,c as y,z as N,A as d,b as r,hl as P,E as $,o as f,q as D}from"./index-UZF2dixE.js";import{w as h,k,a as t,b as S,z as _,s as I,c as C,f as M,e as L,d as T,g as q,h as j,m as w,i as x,n as B,j as U,l as K,o as W,M as F}from"./ui-B2kucEDK.js";import{d as R}from"./format-Ch1S6jpb.js";import{e as V}from"./styles-D-6H56P4.js";import{M as G,m as H}from"./meter-card-base-DqrFaOO5.js";import{T as Y}from"./toast-controller-BPX0Tkjm.js";const Z=O`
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
`,J=[V,Z],oe=O`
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
`;var Q=Object.defineProperty,X=Object.getOwnPropertyDescriptor,c=(e,a,s,n)=>{for(var l=n>1?void 0:n?X(a,s):a,i=e.length-1,p;i>=0;i--)(p=e[i])&&(l=(n?p(a,s,l):p(l))||l);return n&&l&&Q(a,s,l),l};const E={hours:"r24h",days:"r30d",months:"r12m"},A={first:"reasonFirst",replaced:"reasonReplaced",source_changed:"reasonSource"},ee=e=>String(e).padStart(2,"0"),te=(e,a)=>{const[s,n]=a.night_from.split(":").map(Number),[l,i]=a.night_to.split(":").map(Number),p=s*60+n,b=l*60+i;return p<=b?e>=p&&e<b:e>=p||e<b};let o=class extends G{constructor(){super("hours"),this.canAck=!1,this.readingAt="",this.rules=null,this.snooze=null,this.night=void 0,this.bars=[],this.alerts=[],this.readings=[],this.toaster=new Y(this,{ms:4e3}),this.f1="",this.f2="",this.f3="",this.replacePv=null,this.replaceOk=!1,this.listsStale=!1,this.unit="m3",this.kind="",this.alertsSeq=0,this.readingsSeq=0}get notice(){return this.toaster.text}updated(e){this.readingAt&&e.get("dlg")==="reading"&&!this.dlg&&this.fire("close")}fetchDetail(){return h.meter(this.meterId)}async afterLoad(e){this.canManage&&this.loadReadings(),this.readingAt&&this.canManage&&this.openDlg("reading"),await this.loadAlerts(),e()&&this.loadSeries()}titles(e){return{heading:e.display_name??"",subheading:[k(e.kind),e.area_name,e.floor_name].filter(Boolean).join(" · ")}}texts(){return{loadError:t("cardLoadError"),retry:t("retry")}}async loadAlerts(){const e=++this.alertsSeq,a=this.meterId;let s;try{s=(await h.events("open",a)).items}catch{e===this.alertsSeq&&a===this.meterId&&(this.listsStale=!0);return}e!==this.alertsSeq||a!==this.meterId||(this.alerts=s,this.listsStale=!1)}async loadReadings(){const e=++this.readingsSeq,a=this.meterId;let s;try{s=await h.manualReadings(a)}catch{e===this.readingsSeq&&a===this.meterId&&(this.listsStale=!0);return}e!==this.readingsSeq||a!==this.meterId||(this.readings=s,this.listsStale=!1)}async fetchSeries(e,a,s,n){const l=await h.series(this.meterId,a,s,n),i=g();return()=>{const p=S(this.meterId,this.alerts)==="leak",b=this.rules;if(e==="hours")this.bars=l.map(v=>{const u=_(new Date(v.start),i),m=b?te(u.h*60+u.mi,b):!1;return{label:ee(u.h),value:v.litres??0,win:m,leak:m&&p}});else if(e==="days")this.bars=l.map(v=>({label:String(_(new Date(v.start),i).d),value:(v.litres??0)/1e3}));else{const v=new Map;for(const u of l){const m=_(new Date(u.start),i),z=`${m.mo}/${String(m.y).slice(2)}`;v.set(z,(v.get(z)??0)+(u.litres??0)/1e3)}this.bars=[...v.entries()].map(([u,m])=>({label:u,value:m}))}}}flash(e){this.toaster.show(e)}async act(e,a){if(!this.busy){this.busy=!0,this.actionError="";try{const s=await e();a?.(s),this.fire("changed")}catch(s){this.actionError=s instanceof y&&s.code==="revision_conflict"?t("conflict"):N(s),s instanceof y&&s.code==="revision_conflict"&&await this.refresh()}finally{this.busy=!1}}}ack(e){this.act(()=>h.ack(e.id),()=>{this.flash(t("acked")),this.loadAlerts()})}doSnooze(e,a){const s=this.snooze&&a!==null?a:void 0;this.act(()=>h.snooze(e.id,s),n=>{this.flash(I(n,s,new Date,g())),this.loadAlerts()})}openDlg(e){const a=this.detail;this.actionError="",this.f1=e==="rename"?a?.display_name??"":e==="replace"?a?.value_l!=null?String(a.value_l/1e3):"":e==="reading"?C(this.readingAt?new Date(this.readingAt):new Date,g()):"",this.f2=e==="replace"?"0":"",this.f3="",this.replacePv=null,this.replaceOk=!1,this.kind=a?.kind??"other",this.unit="m3",this.dlg=e}save(){const e=this.detail;if(e)if(this.dlg==="rename"){const a=this.f1.trim();if(!a)return void(this.actionError=t("nameRequired"));this.act(()=>h.patchMeter(e,{display_name:a,...this.kind!==e.kind?{kind:this.kind}:{}}),()=>{this.dlg="",this.refresh()})}else if(this.dlg==="replace"){const a=Number(this.f1.trim().replace(",",".")),s=Number(this.f2.trim().replace(",","."));if(this.f1.trim()===""||!Number.isFinite(a)||a<0||this.f2.trim()===""||!Number.isFinite(s)||s<0)return void(this.actionError=t("replaceBad"));const n={old_final_reading_l:a*1e3,new_start_reading_l:s*1e3},l=this.replacePv;if(!l)return void this.act(async()=>{this.replacePv=await h.previewReplace(e,n)});if(l.needs_confirm&&!this.replaceOk)return void(this.actionError=t("replaceConfirmNeeded"));this.act(()=>h.replaceMeter(e,{...n,note:this.f3.trim()||void 0,confirm:l.needs_confirm&&this.replaceOk}).catch(i=>{const p=i instanceof y&&i.code==="replacement_needs_confirm"?i.body.details?.preview:void 0;throw p&&(this.replacePv=p,this.replaceOk=!1),i}),()=>{this.dlg="",this.load()})}else if(this.dlg==="reading"){const a=this.f2.trim().replace(",","."),s=M(this.f1,g());if(!a||!Number.isFinite(Number(a))||Number(a)<0||!s)return void(this.actionError=t("replaceBad"));this.act(()=>h.addManual(e.id,{read_at:s.toISOString(),value:a,unit:this.unit,note:this.f3.trim()||void 0}),()=>{this.dlg="",this.flash(t("readingSaved")),this.fire("reading-saved"),this.loadReadings(),this.refresh()})}else this.dlg==="remove"&&this.act(()=>h.retireMeter(e),()=>{this.dlg="",this.fire("close")})}renderAlerts(){if(!this.alerts.length)return this.listsStale?r`<div class="mut" data-lists-stale>${t("staleList")}</div>`:d;const e=new Date,a=g();return r`<h3 class="sec">${t("openAlerts")}</h3>${this.listsStale?r`<div class="mut" data-lists-stale>${t("staleList")}</div>`:d}
      <div class="list" data-open-alerts>${this.alerts.map(s=>r`<div class="li" data-alert=${s.id}>
        <div class="grow"><div class="t1">${L(s.kind)} · ${T(s)}</div><div class="t2 wrap">${t("colSince")} <span class="num">${q(s.opened_at,e,a)}</span>${s.snoozed_until?r` · ${t("snoozedUntil",{t:j(s.snoozed_until,e,a)})}`:d}</div></div>
        ${this.canAck?r`<span class="acts">${s.can_ack?r`<sw-button variant="primary" size="sm" data-ack ?disabled=${this.busy} @click=${()=>this.ack(s)}>${t("ack")}</sw-button>`:d}
          ${s.can_snooze?r`<water-snooze .settings=${this.snooze} ?disabled=${this.busy} @snooze=${n=>this.doSnooze(s,n.detail.minutes)}></water-snooze>`:d}</span>`:d}
      </div>`)}</div>`}renderReadings(){return this.canManage?r`<div class="row"><h3 class="sec">${t("readings")}</h3><span class="sp"></span><sw-button size="sm" data-reading @click=${()=>this.openDlg("reading")}>${t("manualReading")}</sw-button></div>
      ${this.readings.length?r`<div class="list" data-readings>${this.readings.slice(0,5).map(e=>r`<div class="li"><div class="grow"><div class="t1"><span class="num">${w(e.litres)}</span> ${t("m3")}</div>
            <div class="t2">${x(e.read_at,g())} · ${e.voided_at?t("readingVoided"):e.effect_reason==="replacement_final"||e.effect_reason==="replacement_kept"?t("effFinal"):e.effect==="allocation"?t("effAllocation"):t("effRecorded")}${e.note?` · ${e.note}`:""}</div></div>
            ${e.voided_at?d:r`<sw-button variant="ghost" size="sm" data-undo-reading ?disabled=${this.busy} @click=${()=>void this.act(()=>h.undoManual(this.meterId,e.id),()=>{this.loadReadings(),this.refresh()})}>${t("readingUndo")}</sw-button>`}</div>`)}</div>`:r`<div class="mut">${t("noReadings")}</div>`}`:d}renderBody(e){const a=S(e.id,this.alerts),s=B(e),n=this.rules?`${this.rules.night_from}-${this.rules.night_to}`:"",l=e.rules&&Object.keys(e.rules).length>0;return r`<div class="body" data-meter-card=${e.id}>
      <div class="row">${U(e,a)}</div>
      ${this.notice?r`<div class="notice" role="status">${this.notice}</div>`:d}
      <dl class="kv">
        <dt>${t("fArea")}</dt><dd>${e.area_name??"-"}${e.floor_name?` · ${e.floor_name}`:""}</dd>
        <dt>${t("fReading")}</dt><dd><span class="num">${w(e.value_l)}</span> <span class="mut">${t("m3")}</span></dd>
        <dt>${t("fLast")}</dt><dd><span class="num">${x(e.last_report_at,g())}</span></dd>
        <dt>${t("fUnit")}</dt><dd>${t("fUnitValue")}</dd>
        <dt>${t("fKind")}</dt><dd>${k(e.kind)}</dd>
        <dt>${t("fNight")}</dt><dd>${s?t("fNightOff"):this.night===null||this.night===void 0?"-":r`<span class="num ${a==="leak"?"bad":""}">${K(this.night)}</span> ${t("lph")}`}</dd>
        <dt>${t("fRules")}</dt><dd data-meter-rules>${this.rules?l?t("fRulesOwn",{w:n}):t("fRulesDefault",{w:n}):t("fRulesUnknown")}</dd>
      </dl>
      <div class="row"><h3 class="sec">${t("usage")}</h3><span class="sp"></span>
        ${this.rangeSeg(t("range"),i=>t(E[i]))}</div>
      ${this.chartError?r`<div class="alert err" role="alert">${t("chartError")}</div>`:W(this.bars,t("chartAria",{r:t(E[this.range])}),this.range==="hours"?i=>String(Math.round(i)):i=>i.toFixed(i<10?2:1))}
      ${this.range==="hours"?r`<div class="mut" data-night-note>${this.rules?t("nightNote",{w:n}):t("nightNoteNoWindow")}</div>`:d}
      ${this.renderAlerts()}
      <h3 class="sec">${t("epochs")}</h3>
      <div class="list" data-epochs>${e.epochs.map(i=>r`<div class="li"><div class="grow"><div class="t1">${A[i.reason]?t(A[i.reason]):i.reason} · <span class="num">${R(i.started_at)}</span></div>
        <div class="t2 wrap">${t("epochStart")} <span class="num">${w(i.start_reading_l)}</span>${i.ended_at?r` · ${t("epochUntil")} <span class="num">${R(i.ended_at)}</span>`:""}${i.note?` · ${i.note}`:""}</div></div>${i.ended_at?d:r`<span class="chip c-acc nodot">${t("epochActive")}</span>`}</div>`)}</div>
      ${this.renderReadings()}
      ${this.actionError&&!this.dlg?r`<div class="alert err" role="alert" data-meter-action-error>${this.actionError}</div>`:d}
      ${this.canManage?this.actionsRow({rename:t("rename"),replace:t("replace"),pause:e.status==="paused"?t("resume"):t("pause"),remove:t("remove"),pauseDisabled:this.busy||e.status==="retired",onRename:()=>this.openDlg("rename"),onReplace:()=>this.openDlg("replace"),onPause:()=>void this.act(()=>h.patchMeter(e,{status:e.status==="paused"?"active":"paused"}),()=>void this.load()),onRemove:()=>this.openDlg("remove")}):d}
    </div>`}replaceInput(e){e(),this.replacePv=null,this.replaceOk=!1}replacePreview(){const e=this.replacePv;if(!e)return d;const a=e.final,s=a?a.effect==="allocation"?t("replacePreviewAdd",{v:w(a.added_l),from:x(a.from,g())}):a.reason==="below_counter"?t("replacePreviewBelow",{v:w(a.last_reading_l)}):t("replacePreviewKept"):t("replacePreviewNone");return r`<div class="alert ${e.needs_confirm?"warn":"info"} wide" role="status" data-replace-preview=${e.needs_confirm?"confirm":"ok"}>
      <div>
        <div data-replace-preview-main>${s}</div>
        ${a?.typical_daily_l!=null?r`<div class="mut" data-replace-typical>${t("replaceTypical",{v:w(a.typical_daily_l),e:w(a.expected_l)})}</div>`:d}
        ${e.warnings.map(n=>r`<div data-replace-warning=${n.code}><b>${n.code==="outlier"?t("replaceOutlier"):t("replaceResetSeen",{at:x(n.at,g())})}</b></div>`)}
        ${e.needs_confirm?r`<sw-checkbox data-replace-confirm .checked=${this.replaceOk} label=${t("replaceConfirm")} @change=${n=>{this.replaceOk=P(n),this.actionError=""}}></sw-checkbox>`:d}
        ${a?.effect==="allocation"?r`<div class="mut" data-replace-undo>${t("replaceUndoNote",{h:e.undo_window_hours})}</div>`:d}
      </div>
    </div>`}field(e,a,s,n,l={}){return r`<sw-field class="fld ${l.wide?"wide":""}" label=${a} unit=${l.suffix??""}><input id=${e} type=${l.type??"text"} inputmode=${l.type?"text":"decimal"} .value=${s} @input=${i=>n(i.target.value)} /></sw-field>`}renderDialogs(){const e=this.actionError&&this.dlg?r`<div class="alert err wide" role="alert">${this.actionError}</div>`:d,a=(s,n=!1)=>r`<sw-button slot="footer" variant=${n?"danger":"primary"} data-dialog-save ?disabled=${this.busy} @click=${()=>this.save()}>${s}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${t("cancel")}</sw-button>`;return r`
      <sw-dialog ?open=${this.dlg==="remove"} heading=${t("removeTitle")} data-meter-remove-dialog @close=${()=>this.dlg=""}>
        <div>${t("removeBody")}</div>${e}${a(t("remove"),!0)}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="rename"} heading=${t("renameTitle")} data-meter-rename-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wrn",t("meterName"),this.f1,s=>this.f1=s,{type:"text",wide:!0})}
          <sw-field class="fld wide" label=${t("meterKind")}><select id="wkd" @change=${s=>this.kind=s.target.value}>${F.map(s=>r`<option value=${s} ?selected=${s===this.kind}>${k(s)}</option>`)}</select></sw-field>${e}</div>
        ${a(t("save"))}
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="replace"} heading=${t("replace")} data-meter-replace-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wfr",t("replaceFinal"),this.f1,s=>this.replaceInput(()=>this.f1=s),{suffix:t("m3")})}${this.field("wsr",t("replaceStart"),this.f2,s=>this.replaceInput(()=>this.f2=s),{suffix:t("m3")})}
          ${this.field("wnt",t("replaceNote"),this.f3,s=>this.f3=s,{type:"text",wide:!0})}${this.replacePreview()}${e}</div>
        <sw-button slot="footer" variant="primary" data-dialog-save ?disabled=${this.busy||!!this.replacePv?.needs_confirm&&!this.replaceOk} @click=${()=>this.save()}>${this.replacePv?t("replaceGo"):t("replaceCheck")}</sw-button><sw-button slot="footer" @click=${()=>this.dlg=""}>${t("cancel")}</sw-button>
      </sw-dialog>
      <sw-dialog ?open=${this.dlg==="reading"} heading=${t("manualReading")} data-meter-reading-dialog @close=${()=>this.dlg=""}>
        <div class="form">${this.field("wra",t("readingAt"),this.f1,s=>this.f1=s,{type:"datetime-local",wide:!0})}
          ${this.field("wrv",t("readingValue"),this.f2,s=>this.f2=s)}
          <sw-field class="fld" label=${t("fUnit")}><select id="wru" @change=${s=>this.unit=s.target.value}><option value="m3" ?selected=${this.unit==="m3"}>${t("m3")}</option><option value="L" ?selected=${this.unit==="L"}>${t("litre")}</option></select></sw-field>
          ${this.field("wrn2",t("readingNote"),this.f3,s=>this.f3=s,{type:"text",wide:!0})}${e}</div>
        ${a(t("save"))}
      </sw-dialog>`}};o.styles=[J,H];c([$({type:Boolean})],o.prototype,"canAck",2);c([$()],o.prototype,"readingAt",2);c([$({attribute:!1})],o.prototype,"rules",2);c([$({attribute:!1})],o.prototype,"snooze",2);c([$({attribute:!1})],o.prototype,"night",2);c([f()],o.prototype,"bars",2);c([f()],o.prototype,"alerts",2);c([f()],o.prototype,"readings",2);c([f()],o.prototype,"f1",2);c([f()],o.prototype,"f2",2);c([f()],o.prototype,"f3",2);c([f()],o.prototype,"replacePv",2);c([f()],o.prototype,"replaceOk",2);c([f()],o.prototype,"listsStale",2);c([f()],o.prototype,"unit",2);c([f()],o.prototype,"kind",2);o=c([D("water-meter-card")],o);const de=Object.freeze(Object.defineProperty({__proto__:null,get WaterMeterCard(){return o}},Symbol.toStringTag,{value:"Module"}));export{oe as a,de as m,J as w};
