import{iE as he,iF as me,n as R,E as x,o as d,a as q,z as $,b4 as B,c as z,A as r,b as a,hH as ue,q as F,K as se,O as T,p as we,f as ve,gj as ge,aW as M,am as b,bf as te,eh as fe,b6 as $e,gp as be}from"./index-DMovrgfE.js";import"./sw-table-CaBbxO8J.js";import"./sw-chip-CzQLu7D6.js";import{m as P}from"./catalog-CFpFfbn-.js";import{E as ye,t as xe}from"./events-CWrgIUt6.js";import{b as ke}from"./recordings-YM2QzjVC.js";import{f as k,e as _e}from"./exports-2B8-y6tQ.js";import{p as ae,g as ze,b as Te,r as Ce,u as Ie,v as ie,d as H,e as Se,f as Ee,h as A,i as U,P as Le,C as y,a as L,j as De,l as Pe,c as Ae,k as Ne,m as Oe,F as Re}from"./cases-D9g_q_xi.js";import{b as ne}from"./bubble-chrome-DwYzqFeC.js";import{I as re}from"./investigate-r5-css-DOVwyBmg.js";import{a as j}from"./investigate-time-D4SBvQVv.js";import{t}from"./investigate-yqUOXu_e.js";import{c as N}from"./confirm-dialog-Bb5HDm6b.js";import{c as qe}from"./architect-request-Dy63V_du.js";import{l as Be,e as n,p as W,f as K,c as Fe,a as je,n as Me,w as He,i as D,b as V,S as G,s as Z,m as Ue,o as We,d as Q,g as Ke,h as Ve,j as Ge,k as J,q as Y,r as Ze}from"./logic-BrwmpRqO.js";import"./sw-logo-art-PLtEZJxU.js";import"./bytes-YNH61tyU.js";var Qe=Object.defineProperty,Je=Object.getOwnPropertyDescriptor,f=(e,s,i,o)=>{for(var l=o>1?void 0:o?Je(s,i):s,c=e.length-1,u;c>=0;c--)(u=e[c])&&(l=(o?u(s,i,l):u(l))||l);return o&&l&&Qe(s,i,l),l};const X=4,Ye=6,Xe=8;let v=class extends q{constructor(){super(...arguments),this.caseId="",this.caseTitle="",this.items=[],this.canManage=!1,this.tz="Asia/Jerusalem",this.handDelivery=null,this.data=null,this.error="",this.info="",this.busy=!1,this.all=!1,this.draft=null,this.draftError="",this.itemsPage=1,this.answer=null,this.copied="",this.detail=null,this.eventsPage=1,this.loadedFor=""}updated(e){e.has("caseId")&&this.caseId&&this.loadedFor!==this.caseId&&this.load()}async load(){const e=this.caseId;this.loadedFor=e;try{const s=await Be(e);if(this.caseId!==e)return;this.data=s,this.error="",this.hidden=!s.can_share}catch(s){if(this.caseId!==e)return;this.error=$(s)||n("loadError")}}when(e){if(!e)return"—";const s=new Date(e);return Number.isNaN(s.getTime())?e:B(s,{timeZone:this.tz})}async act(e){this.busy=!0,this.error="";try{await e()}catch(s){this.error=$(s),s instanceof z&&(s.status===409||s.status===404)&&await this.load()}finally{this.busy=!1}}openNew(){const e=this.data;if(!e)return;const s=e.defaults.hours;this.draft={recipient:"",title:this.caseTitle.slice(0,120),message:"",hours:s===24||s===168?s:72,downloadsRaw:String(e.defaults.downloads),items:this.items.filter(W).map(i=>i.id)},this.draftError="",this.itemsPage=1}toggleItem(e,s){if(!this.draft)return;const i=new Set(this.draft.items);s?i.add(e):i.delete(e),this.draft={...this.draft,items:this.items.filter(o=>i.has(o.id)).map(o=>o.id)}}async preserve(e){await this.act(async()=>{await ae(this.caseId,e.id),this.dispatchEvent(new CustomEvent("case-changed",{bubbles:!0,composed:!0}))})}async create(){const e=this.draft,s=this.data;if(!e||!s)return;const i=Number(e.downloadsRaw);if(!K({...e,downloads:i},s.ranges.downloads)){this.draftError=e.items.length?"":n("nEmpty");return}this.busy=!0,this.draftError="";try{const o=await Fe(this.caseId,{recipient:e.recipient.trim(),title:e.title.trim(),message:e.message.trim(),hours:e.hours,downloads:i,items:e.items});this.draft=null,this.answer={kind:"link",got:o},this.copied="",await this.load()}catch(o){this.draftError=$(o),o instanceof z&&o.status===409&&await this.load()}finally{this.busy=!1}}async openLog(e){await this.act(async()=>{this.detail=await je(this.caseId,e.id),this.eventsPage=1})}async reissue(e){await N({heading:n("cCodeTitle"),body:n("cCodeBody"),confirmLabel:n("cCodeOk"),focusCancel:!0})&&await this.act(async()=>{const s=await Me(this.caseId,e.id);this.detail=null,this.answer={kind:"code",got:s},this.copied="",await this.load()})}async withdraw(e){await N({heading:n("cWithdrawTitle"),body:n("cWithdrawBody"),confirmLabel:n("cWithdrawOk"),danger:!0,focusCancel:!0})&&await this.act(async()=>{await He(this.caseId,e.id),this.detail=null,this.info=n("withdrawn"),setTimeout(()=>this.info="",4e3),await this.load()})}async copy(e,s){this.copied=await qe(s)?e:"failed"}renderLink(e){const s=D(e),i=s?n("until",{time:this.when(e.expires_at)}):n("endedAt",{time:this.when(e.ended_at??e.expires_at)}),o=!s&&e.ended_reason&&e.ended_reason!=="expired"?` · ${V(e.ended_reason)}`:"";return a`<div class="lk" data-evidence-link=${e.id} data-state=${e.state}>
      <div class="head"><strong dir="auto">${e.title}</strong><sw-badge kind=${G[e.state]} label=${Z(e.state)}></sw-badge></div>
      <div class="meta"><span dir="auto">${n("forRecipient",{name:e.recipient})}</span> · ${i}${o} · ${n("files",{n:e.files,size:k(e.bytes)})}</div>
      <div class="acts">
        <sw-button size="sm" variant="ghost" icon="history" data-evidence-log ?disabled=${this.busy} @click=${()=>void this.openLog(e)}>${n("log")}</sw-button>
        ${s?a`<sw-button size="sm" icon="lock" data-evidence-code ?disabled=${this.busy} @click=${()=>void this.reissue(e)}>${n("code")}</sw-button>
          <sw-button size="sm" variant="ghost" icon="close" data-evidence-withdraw ?disabled=${this.busy} @click=${()=>void this.withdraw(e)}>${n("withdraw")}</sw-button>`:r}
      </div>
    </div>`}renderBody(){if(!this.data&&this.error)return a`<div class="quiet" data-evidence-error><span class="err" role="alert">${n("loadError")}: ${this.error}</span>
        <sw-button size="sm" icon="refresh" @click=${()=>void this.load()}>${n("retry")}</sw-button></div>`;const e=this.data;if(!e)return a`<div class="hint" role="status" data-evidence-loading>${n("loading")}</div>`;const s=this.handDelivery;if(!e.enabled||e.missing.length)return a`<div class="quiet" data-evidence-quiet=${e.enabled?"unreachable":"off"}>
        <span>${e.enabled?n("unreachable",{reason:Ue(e.missing)}):n("off")}</span>
        ${s?a`<sw-button size="sm" icon="download" data-evidence-hand ?disabled=${this.busy} @click=${()=>s()}>${n("hand")}</sw-button><span class="hint">${n("handHint")}</span>`:r}
      </div>`;const i=We(e.links),o=i.filter(D).length,l=this.all?i:i.slice(0,X);return a`
      <div class="bar">
        <span class="count" aria-live="polite">${o?n("openCount",{n:o}):""}</span>
        <sw-button size="sm" variant="primary" icon="link" data-evidence-new ?disabled=${this.busy} @click=${()=>this.openNew()}>${n("newLink")}</sw-button>
      </div>
      ${this.error?a`<div class="err" role="alert" data-evidence-action-error>${this.error}</div>`:r}
      ${this.info?a`<div class="ok" role="status">${this.info}</div>`:r}
      ${i.length?a`<div class="links" data-evidence-links>${l.map(c=>this.renderLink(c))}</div>`:a`<div class="hint" data-evidence-none>${n("none")}</div>`}
      ${i.length>X?a`<sw-button class="more" size="sm" variant="ghost" data-evidence-all @click=${()=>this.all=!this.all}>${this.all?n("showLess"):n("showAll",{n:i.length})}</sw-button>`:r}`}itemWhat(e){const s=e.kind==="clip"?n("kClip"):e.kind==="snapshot"?n("kSnapshot"):e.kind==="event"?n("kEvent"):n("kNote"),i=e.from_at??e.event?.occurred_at??null,o=e.kind==="note"?(e.note||"").replace(/\s+/g," ").slice(0,60):"";return[s,e.camera_name,i?this.when(i):"",o].filter(Boolean).join(" · ")}renderNew(){const e=this.draft,s=this.data;if(!e||!s)return r;const i=s.ranges.downloads,o=Number(e.downloadsRaw),l=Number.isInteger(o)&&o>=i.min&&o<=i.max,c=Q(this.items,this.itemsPage,Ye),u=new Set(e.items),p=K({...e,downloads:o},i),ce=s.ranges.hours.filter(m=>m===24||m===72||m===168),pe=this.items.some(m=>m.kind==="note");return a`<sw-dialog open wide heading=${n("nTitle")} subheading=${n("nSub")} data-evidence-new-dialog @close=${()=>this.draft=null}>
      <div class="stack">
        <div class="form">
          <sw-field label=${n("nRecipient")}><input maxlength="120" data-evidence-recipient placeholder=${n("nRecipientPh")} .value=${e.recipient}
            @input=${m=>this.draft={...e,recipient:m.target.value}} /></sw-field>
          <sw-field label=${n("nHeading")}><input maxlength="120" dir="auto" data-evidence-title .value=${e.title}
            @input=${m=>this.draft={...e,title:m.target.value}} /></sw-field>
          <sw-field class="wide" label=${n("nMessage")}><textarea rows="2" maxlength="1000" dir="auto" data-evidence-message .value=${e.message}
            @input=${m=>this.draft={...e,message:m.target.value}}></textarea></sw-field>
          <div class="row wide">
            <span class="lbl">${n("nHours")}</span>
            <sw-segmented size="sm" label=${n("nHours")} value=${String(e.hours)} data-evidence-hours
              .options=${ce.map(m=>({value:String(m),label:n(m===24?"h24":m===72?"h72":"h168"),attrs:{"data-hours":String(m)}}))}
              @change=${m=>this.draft={...e,hours:Number(m.detail.value)}}></sw-segmented>
            <span class="lbl">${n("nDownloads")}</span>
            <input type="number" inputmode="numeric" min=${i.min} max=${i.max} step="1" aria-label=${n("nDownloads")} data-evidence-downloads .value=${e.downloadsRaw}
              aria-invalid=${l?"false":"true"} @input=${m=>this.draft={...e,downloadsRaw:m.target.value}} />
          </div>
        </div>
        <div class="row"><h4>${n("nItems")}</h4><span class="hint" data-evidence-chosen>${n("nItemsCount",{n:e.items.length})}</span>
          <sw-button size="sm" variant="ghost" data-evidence-pick-all @click=${()=>this.draft={...e,items:this.items.filter(W).map(m=>m.id)}}>${n("nAll")}</sw-button>
          <sw-button size="sm" variant="ghost" data-evidence-pick-none @click=${()=>this.draft={...e,items:[]}}>${n("nNone")}</sw-button></div>
        <div class="picks" data-evidence-picks>
          ${c.rows.map(m=>{const S=Ke(m);return a`<label class="pick" data-evidence-pick=${m.id} data-pickable=${String(S)} data-kind=${m.kind}>
              <sw-checkbox in-label labelHidden label=${this.itemWhat(m)} .checked=${u.has(m.id)} ?disabled=${!S||this.busy} @change=${E=>this.toggleItem(m.id,ue(E))}></sw-checkbox>
              <span class="what" dir="auto" title=${this.itemWhat(m)}>${this.itemWhat(m)}</span>
              ${S?r:m.preservation==="preserving"?a`<span class="hint">${n("preserving")}</span>`:this.canManage&&Ve(m)?a`<sw-button size="sm" variant="ghost" icon="download" data-evidence-preserve ?disabled=${this.busy} @click=${E=>{E.preventDefault(),this.preserve(m)}}>${n("preserve")}</sw-button>`:a`<span class="hint">${n("notPreserved")}</span>`}
            </label>`})}
        </div>
        ${c.pages>1?a`<div class="pager" data-evidence-pager>
            <sw-button size="sm" variant="ghost" ?disabled=${c.page<=1} @click=${()=>this.itemsPage=c.page-1}>${n("nPrev")}</sw-button>
            <span class="num">${n("nPage",{page:c.page,pages:c.pages})}</span>
            <sw-button size="sm" variant="ghost" ?disabled=${c.page>=c.pages} @click=${()=>this.itemsPage=c.page+1}>${n("nNext")}</sw-button></div>`:r}
        ${pe?a`<div class="hint">${n("noteHint")}</div>`:r}
        ${this.draftError?a`<div class="err" role="alert" data-evidence-new-error>${this.draftError}</div>`:r}
      </div>
      <sw-button slot="footer" variant="ghost" @click=${()=>this.draft=null}>${n("nCancel")}</sw-button>
      <sw-button slot="footer" variant="primary" icon="link" data-evidence-create ?disabled=${this.busy||!p} @click=${()=>void this.create()}>${this.busy?n("nCreating"):n("nCreate")}</sw-button>
    </sw-dialog>`}renderAnswer(){const e=this.answer;if(!e)return r;const{got:s}=e,i=()=>{this.answer=null,this.copied=""};return a`<sw-dialog open wide heading=${e.kind==="link"?n("rTitle"):n("rCodeTitle")} subheading=${s.link.title} data-evidence-answer=${e.kind} @close=${i}>
      <div class="stack">
        <div class="block" data-evidence-url-block>
          <b>${n("rLink")}</b>
          <span class="url ltr" data-evidence-url>${s.url}</span>
          <sw-button size="sm" icon="copy" data-evidence-copy-link @click=${()=>void this.copy("link",s.url)}>${this.copied==="link"?n("rCopied"):n("rCopyLink")}</sw-button>
        </div>
        <div class="block" data-evidence-code-block>
          <b>${n("rCode")}</b>
          <span class="code ltr" data-evidence-code-value aria-label=${s.code.split("").join(" ")}>${Ge(s.code)}</span>
          <sw-button size="sm" icon="copy" data-evidence-copy-code @click=${()=>void this.copy("code",s.code)}>${this.copied==="code"?n("rCopied"):n("rCopyCode")}</sw-button>
        </div>
        <div class="warn" role="note">${n("rNever")}</div>
        ${this.copied==="failed"?a`<div class="err" role="alert">${n("rCopyFailed")}</div>`:r}
        <div class="hint" data-evidence-proof title=${s.link.sha256}>${n("rProof",{sha:J(s.link.sha256),kid:s.link.key_id})}</div>
      </div>
      <sw-button slot="footer" variant="primary" icon="check" data-evidence-done @click=${i}>${n("rDone")}</sw-button>
    </sw-dialog>`}renderLog(){const e=this.detail;if(!e)return r;const s=e.link,i=D(s),o=Q(e.events,this.eventsPage,Xe),l=s.device;return a`<sw-dialog open wide heading=${n("gTitle")} subheading=${s.title} data-evidence-log-dialog @close=${()=>this.detail=null}>
      <div class="stack">
        <div class="lines">
          <div class="meta"><sw-badge kind=${G[s.state]} label=${Z(s.state)}></sw-badge> <span dir="auto">${n("forRecipient",{name:s.recipient})}</span></div>
          <div class="meta">${n("gCreated",{time:this.when(s.created_at),name:s.created_by})} · ${i?n("until",{time:this.when(s.expires_at)}):`${n("endedAt",{time:this.when(s.ended_at??s.expires_at)})}${s.ended_reason?` · ${V(s.ended_reason)}`:""}`}</div>
          ${l?a`<div class="meta" data-evidence-device>${n("gDevice",{device:Y(l.device)||"—",time:this.when(l.at),name:l.name??"—"})}${l.open?"":` · ${n("gDeviceClosed")}`}</div>`:r}
          <div class="meta" title=${s.sha256}>${n("rProof",{sha:J(s.sha256),kid:s.key_id})}</div>
        </div>
        <div class="grid2">
          <div class="lines" data-evidence-files>
            <h4>${n("gFiles")}</h4>
            ${e.files.map(c=>a`<div class="line" data-evidence-file=${c.file}><span dir="auto">${c.kind==="package"?n("gWhole"):`${c.name}${c.camera?` · ${c.camera}`:""}`}</span>
              <span class="t">${k(c.bytes)} · ${n("downloadsOf",{n:c.downloads,max:s.max_downloads})}</span></div>`)}
          </div>
          <div class="lines" data-evidence-events>
            <h4>${n("gEvents")}</h4>
            ${o.rows.length?o.rows.map(c=>a`<div class="line" data-evidence-event=${c.kind}><span dir="auto">${Ze(c)}${c.file?` · ${c.file}`:""}${c.name?` · ${c.name}`:""}${c.device?` · ${Y(c.device)}`:""}</span><span class="t">${this.when(c.at)}</span></div>`):a`<div class="hint">${n("gNoEvents")}</div>`}
            ${o.pages>1?a`<div class="pager"><sw-button size="sm" variant="ghost" ?disabled=${o.page<=1} @click=${()=>this.eventsPage=o.page-1}>${n("nPrev")}</sw-button>
              <span class="num">${n("nPage",{page:o.page,pages:o.pages})}</span>
              <sw-button size="sm" variant="ghost" ?disabled=${o.page>=o.pages} @click=${()=>this.eventsPage=o.page+1}>${n("nNext")}</sw-button></div>`:r}
          </div>
        </div>
        ${this.error?a`<div class="err" role="alert">${this.error}</div>`:r}
      </div>
      ${i?a`<sw-button slot="footer" variant="ghost" icon="close" data-evidence-log-withdraw ?disabled=${this.busy} @click=${()=>void this.withdraw(s)}>${n("withdraw")}</sw-button>
        <sw-button slot="footer" icon="lock" data-evidence-log-code ?disabled=${this.busy} @click=${()=>void this.reissue(s)}>${n("code")}</sw-button>`:r}
      <sw-button slot="footer" variant="primary" @click=${()=>this.detail=null}>${n("rDone")}</sw-button>
    </sw-dialog>`}render(){return this.data&&!this.data.can_share?r:a`<sw-card heading=${n("title")} subheading=${n("sub")} data-evidence-card>${this.renderBody()}</sw-card>
      ${this.renderNew()}${this.renderAnswer()}${this.renderLog()}`}};v.styles=R`
    :host { display: block; }
    :host([hidden]) { display: none; }
    .quiet { display: flex; flex-direction: column; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
    .quiet .hint, .hint { font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .quiet sw-button { align-self: flex-start; }
    .bar { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; margin-block-end: var(--sw-s-2); }
    .bar .count { flex: 1; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .links { display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .lk { display: flex; flex-direction: column; gap: var(--sw-s-1h); padding: var(--sw-s-2) var(--sw-s-2); border: thin solid var(--sw-border); border-radius: var(--sw-r-md); background: var(--sw-surface); min-inline-size: 0; }
    .lk[data-state='blocked'] { border-color: var(--sw-danger); }
    .lk .head { display: flex; align-items: center; gap: var(--sw-s-1h); flex-wrap: wrap; min-inline-size: 0; }
    .lk .head strong { font-size: var(--sw-fs-sm); color: var(--sw-heading); overflow-wrap: anywhere; min-inline-size: 0; }
    .meta { font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
    .acts { display: flex; gap: var(--sw-s-1); flex-wrap: wrap; justify-content: flex-end; }
    .more { margin-block-start: var(--sw-s-1h); }
    .err { color: var(--sw-danger-text); font-size: var(--sw-fs-sm); }
    .ok { color: var(--sw-success-text); font-size: var(--sw-fs-sm); }
    .ltr { direction: ltr; unicode-bidi: isolate; }
    /* the dialogs */
    .form { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2) var(--sw-s-3); }
    .form .wide { grid-column: 1 / -1; }
    .form input, .form textarea { inline-size: 100%; box-sizing: border-box; }
    .row { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; }
    .row .lbl { font-size: var(--sw-fs-xs); color: var(--sw-text-2); }
    input[type='number'] {
      font: inherit; font-size: var(--sw-fs-sm); background: var(--sw-surface); color: var(--sw-text); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-sm); padding: var(--sw-s-1) var(--sw-s-2); min-block-size: var(--sw-s-8); inline-size: 5.5rem; font-variant-numeric: tabular-nums;
    }
    input[type='number']:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    input[aria-invalid='true'] { border-color: var(--sw-danger); }
    .picks { display: flex; flex-direction: column; gap: var(--sw-s-1); }
    .pick { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: var(--sw-s-2); align-items: center; min-block-size: var(--sw-touch); padding: var(--sw-s-1) var(--sw-s-1h); border-radius: var(--sw-r-sm); background: var(--sw-surface-2); font-size: var(--sw-fs-sm); }
    .pick[data-pickable='false'] { color: var(--sw-text-3); }
    .pick .what { min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .pager { display: flex; align-items: center; gap: var(--sw-s-2); justify-content: space-between; font-size: var(--sw-fs-xs); color: var(--sw-text-3); }
    .pager .num { font-variant-numeric: tabular-nums; }
    .block { display: flex; flex-direction: column; gap: var(--sw-s-1h); padding: var(--sw-s-2) var(--sw-s-3); border-radius: var(--sw-r-md); background: var(--sw-surface-2); }
    .block b { font-size: var(--sw-fs-sm); color: var(--sw-heading); }
    .url { font-family: var(--sw-font-mono); font-size: var(--sw-fs-xs); overflow-wrap: anywhere; user-select: all; }
    .code { font-family: var(--sw-font-mono); font-size: var(--sw-fs-2xl); letter-spacing: 0.12em; color: var(--sw-heading); user-select: all; }
    .warn { font-size: var(--sw-fs-sm); color: var(--sw-warning-text); font-weight: var(--sw-fw-semibold); }
    .stack { display: flex; flex-direction: column; gap: var(--sw-s-2); }
    .grid2 { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--sw-s-2); }
    .lines { display: flex; flex-direction: column; gap: var(--sw-s-1); }
    .line { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: var(--sw-s-2); font-size: var(--sw-fs-xs); padding: var(--sw-s-1) 0; border-block-end: thin solid var(--sw-border); }
    .line:last-child { border-block-end: 0; }
    .line .t { color: var(--sw-text-3); font-variant-numeric: tabular-nums; white-space: nowrap; }
    h4 { margin: 0; font-size: var(--sw-fs-xs); color: var(--sw-text-2); font-weight: var(--sw-fw-semibold); }
    @media ${he(me)} {
      .form, .grid2 { grid-template-columns: 1fr; }
    }
  `;f([x()],v.prototype,"caseId",2);f([x()],v.prototype,"caseTitle",2);f([x({attribute:!1})],v.prototype,"items",2);f([x({type:Boolean})],v.prototype,"canManage",2);f([x()],v.prototype,"tz",2);f([x({attribute:!1})],v.prototype,"handDelivery",2);f([d()],v.prototype,"data",2);f([d()],v.prototype,"error",2);f([d()],v.prototype,"info",2);f([d()],v.prototype,"busy",2);f([d()],v.prototype,"all",2);f([d()],v.prototype,"draft",2);f([d()],v.prototype,"draftError",2);f([d()],v.prototype,"itemsPage",2);f([d()],v.prototype,"answer",2);f([d()],v.prototype,"copied",2);f([d()],v.prototype,"detail",2);f([d()],v.prototype,"eventsPage",2);v=f([F("evidence-links-card")],v);var es=Object.defineProperty,ss=Object.getOwnPropertyDescriptor,h=(e,s,i,o)=>{for(var l=o>1?void 0:o?ss(s,i):s,c=e.length-1,u;c>=0;c--)(u=e[c])&&(l=(o?u(s,i,l):u(l))||l);return o&&l&&es(s,i,l),l};const oe={open:"stale",in_review:"recorded",closed:"neutral"},ts={preserved:"recorded",preserving:"partial",nvr_only:"stale",missing:"error",unknown:"unknown",not_in_bundle:"neutral",none:"neutral"},as={ok:"recorded",mismatch:"error",missing:"error",corrupt:"error"},le=e=>e?`${e.slice(0,12)}…`:"—";function O(e){return!e||!e.present?t("ללא חתימה (חבילה מגרסה ישנה, או שהחתימה הוסרה) — נבדקו רק הגיבובים."):e.valid?`${t("חתימה תקינה · Ed25519 · מפתח {kid}",{kid:String(e.kid)})} · ${e.trust==="installation"?e.retired?t("מפתח שהוחלף, מוכר למתקן זה"):t("המפתח הפעיל של מתקן זה"):t("מפתח שאינו מוכר למתקן זה — שלמות בלבד, לא אמון")}`:`${t("חתימה לא תקינה")}${e.reason?` (${e.reason})`:""} — ${t("ה־manifest שונה אחרי הייצוא או שהחתימה זויפה.")}`}const C=(e,s)=>B(new Date(e),{timeZone:s}),is="font-size:var(--sw-fs-md);font-weight:var(--sw-fw-semibold);color:var(--sw-heading);text-decoration:none;border-radius:var(--sw-r-2xs);outline-offset:2px",I="font-size:var(--sw-fs-xs);color:var(--sw-text-3);line-height:1.4",_="font-variant-numeric:tabular-nums",de=e=>a`<a href=${`#/investigate/cases/${String(e.id)}`} style=${is} data-case-link @click=${s=>s.stopPropagation()}>${String(e.title)}</a>${e.imported?a` <sw-badge kind="historic" label=${t("מיובא")} data-case-imported></sw-badge>`:r}`,ns=e=>{const s=String(e.updated),i=j(s);return a`<div style=${`${_};color:var(--sw-heading)`}>${i??C(s)}</div>${i?a`<div style=${`${I};${_}`}><span style="direction:ltr;unicode-bidi:isolate">${C(s)}</span></div>`:r}`},rs=e=>{const s=Number(e.preserved),i=Number(e.clips);return a`<span style=${`${_};font-weight:var(--sw-fw-semibold);color:var(--sw-heading)`}>${s}</span><span style=${`${_};color:var(--sw-text-3)`}> / ${i}</span>`},os=[{key:"title",label:t("תיק"),render:e=>a`${de(e)}${e.tags?a`<div style=${I}>${String(e.tags)}</div>`:r}`},{key:"status",label:t("סטטוס"),width:"120px",render:e=>a`<sw-badge filled kind=${oe[e.status]} label=${y[e.status]}></sw-badge>`},{key:"owner",label:t("בעלים"),width:"120px"},{key:"items",label:t("פריטים"),width:"90px",render:e=>a`<span style=${_}>${String(e.items)}</span>`},{key:"preserved",label:t("עותקים שמורים"),width:"130px",render:rs},{key:"updated",label:t("עודכן"),width:"170px",render:ns}],ls=[{key:"title",label:t("תיק"),render:e=>a`<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">${de(e)}<sw-badge filled kind=${oe[e.status]} label=${y[e.status]}></sw-badge></div>
      <div style=${`${I};${_};margin-block-start:2px`}>${String(e.owner)} · ${t("{n} פריטים",{n:String(e.items)})} · ${t("{n}/{total} שמורים",{n:String(e.preserved),total:String(e.clips)})} · ${j(String(e.updated))??C(String(e.updated))}</div>
      ${e.tags?a`<div style=${I}>${String(e.tags)}</div>`:r}`}],ee="(max-width: 767px)",ds=[{key:"title",label:t("תיק"),render:e=>a`<strong style="font-size:var(--sw-fs-md);color:var(--sw-heading)">${String(e.title)}</strong>`},{key:"status",label:t("סטטוס"),render:e=>a`<sw-badge filled kind=${e.status==="פתוח"?"stale":e.status==="סגור"?"offline":"recorded"} label=${String(e.status)}></sw-badge>`},{key:"owner",label:t("בעלים")},{key:"clips",label:t("קטעים")},{key:"notes",label:t("הערות")},{key:"preserved",label:t("ראיות שמורות"),render:e=>a`${t("{n} שמורות",{n:String(e.preserved)})}${Number(e.missing)?a` <sw-badge filled kind="error" label=${t("{n} חסרות",{n:String(e.missing)})} style="margin-inline-start:6px"></sw-badge>`:""}`},{key:"more",label:"",width:"40px",render:()=>a`<sw-button variant="ghost" size="sm" iconOnly icon="more" label=${t("עוד")}></sw-button>`}];let w=class extends q{constructor(){super(...arguments),this.bubbleSkin=new se(this),this.cases=[],this.canManage=!1,this.loading=!1,this.error="",this.status="all",this.q="",this.creating=!1,this.newTitle="",this.newDesc="",this.newTags="",this.busy=!1,this.canImport=!1,this.importOpen=!1,this.importFile=null,this.importReport=null,this.importBusy=!1,this.importError="",this.forbidden=!1,this.narrow=typeof window<"u"&&window.matchMedia(ee).matches,this.onMq=()=>this.narrow=!!this.mq?.matches,this.qTimer=0}connectedCallback(){super.connectedCallback(),this.mq=window.matchMedia(ee),this.mq.addEventListener("change",this.onMq),this.narrow=this.mq.matches,T()&&this.load()}disconnectedCallback(){super.disconnectedCallback(),this.mq?.removeEventListener("change",this.onMq),window.clearTimeout(this.qTimer)}async load(){this.loading=!0,this.error="";try{const e=await Pe({status:this.status==="all"?void 0:this.status,q:this.q||void 0});this.cases=e.cases,this.canManage=e.can_manage,this.canImport=!!e.can_import,this.forbidden=!1}catch(e){this.forbidden=e instanceof z&&e.status===403,this.error=$(e)}finally{this.loading=!1}}setStatus(e){this.status=e,this.load()}onQuery(e){this.q=e,window.clearTimeout(this.qTimer),this.qTimer=window.setTimeout(()=>void this.load(),250)}async create(){if(this.newTitle.trim()){this.busy=!0,this.error="";try{const e=await Ae({title:this.newTitle.trim(),description:this.newDesc,tags:this.newTags.split(",").map(s=>s.trim()).filter(Boolean)});this.creating=!1,this.newTitle=this.newDesc=this.newTags="",b(`/investigate/cases/${e.id}`)}catch(e){this.error=$(e)}finally{this.busy=!1}}}pickImport(){const e=this.renderRoot.querySelector("[data-bundle-import-file]");e&&(e.value="",e.click())}async onImportFile(e){if(e){this.importFile=e,this.importReport=null,this.importError="",this.importOpen=!0,this.importBusy=!0;try{this.importReport=await ie(e)}catch(s){this.importError=$(s)}finally{this.importBusy=!1}}}async importNow(){if(this.importFile){this.importBusy=!0,this.importError="";try{const e=await Ne(this.importFile);this.importOpen=!1,this.importFile=null,b(`/investigate/cases/${e.case.id}`)}catch(e){this.importError=$(e),e instanceof z&&e.code==="already_imported"&&this.importReport&&(this.importReport={...this.importReport,importable:!1,already_imported:{case_id:String(e.body.details.case_id??""),title:String(e.body.details.title??"")}})}finally{this.importBusy=!1}}}renderImportDialog(){const e=this.importReport,s=this.importFile,i=e?.origin,o=u=>u?C(u):"—",l=i?Oe[A(i)]:"—",c=e?.already_imported;return a`<sw-dialog open heading=${t("ייבוא חבילת ראיות")} subheading=${s?`${s.name} · ${k(s.size)}`:""} data-bundle-import-dialog @close=${()=>this.importOpen=!1}>
      ${this.importBusy&&!e?a`<sw-state-panel state="loading" heading=${t("מאמת את החבילה…")} hint=${t("כל קובץ מגובב מחדש ומושווה ל־manifest; שום דבר עוד לא יובא")}></sw-state-panel>`:r}
      ${this.importError?a`<div class="err" data-import-error role="alert">${this.importError}</div>`:r}
      ${e?a`<div class="verdict" data-import-summary data-ok=${String(e.ok)}>${e.summary??(e.ok?t("החבילה אומתה."):t("האימות נכשל."))}</div>
            <div class="kv" data-import-origin>
              <span>${t("תיק במקור")}</span><strong>${e.case??"—"}</strong>
              <span>${t("יוצא")}</span><strong>${o(i?.exported_at)}${i?.exported_by_display||i?.exported_by?` · ${t("על ידי {name}",{name:i?.exported_by_display||i?.exported_by||""})}`:""}</strong>
              <span>${t("הופקה ב־")}</span><strong data-import-producer data-this-installation=${String(i?.this_installation??"unknown")} data-producer=${A(i)}>${l}${i?.installation_id?a` · <span class="ltr">${i.installation_id}</span>`:r}</strong>
              <span>${t("גרסה")}</span><strong><span class="ltr">Arx ${i?.app_version??"?"} · manifest v${e.schema_version??"?"}</span>${e.supported===!1?` · ${t("לא נתמכת")}`:""}</strong>
              <span>${t("חתימה")}</span><strong data-import-signature>${O(e.signature)}</strong>
              <span>${t("SHA-256 של החבילה")}</span><strong class="ltr" title=${e.bundle?.sha256??""}>${le(e.bundle?.sha256)}</strong>
            </div>
            ${e.files.length||e.extra.length?a`<div class="files" data-import-files>
                  ${e.files.map(u=>a`<div class="r" data-import-file data-status=${u.status}><span class="path" title=${u.path}>${u.path}</span><sw-badge kind=${as[u.status]} label=${Re[u.status]}></sw-badge><span class="hint ltr">${u.bytes==null?"—":k(u.bytes)}</span></div>`)}
                  ${e.extra.map(u=>a`<div class="r" data-import-file data-status="extra"><span class="path" title=${u}>${u}</span><sw-badge kind="error" label=${t("לא ב־manifest")}></sw-badge><span></span></div>`)}
                </div>`:r}
            ${c?a`<div class="hint" data-import-duplicate>${t('החבילה הזו כבר יובאה לתיק "{title}".',{title:c.title})} <sw-button size="sm" variant="ghost" @click=${()=>{this.importOpen=!1,b(`/investigate/cases/${c.case_id}`)}}>${t("פתח את התיק הקיים")}</sw-button></div>`:r}
            ${this.canImport?r:a`<div class="hint">${t("ייבוא כתיק דורש הרשאת ניהול תיקים לכל ההתקנה; אימות מותר לכל מי שקורא תיקים.")}</div>`}
            <div class="hint">${e.authenticity??""} ${t("ייבוא יוצר תיק חדש לקריאה בלבד: שום דבר מהחבילה לא הופך למצלמה, לתוכנית, למשתמש או להגדרה.")}</div>`:r}
      <sw-button slot="footer" variant="ghost" @click=${()=>this.importOpen=!1}>${t("סגור")}</sw-button>
      ${this.canImport?a`<sw-button slot="footer" variant="primary" icon="upload" data-bundle-import-confirm ?disabled=${this.importBusy||!e?.importable} @click=${()=>this.importNow()}>${t("ייבא כתיק")}</sw-button>`:r}
    </sw-dialog>`}renderList(e){return this.loading&&!this.cases.length?a`<sw-state-panel state="loading"></sw-state-panel>`:this.forbidden&&!this.cases.length?a`<sw-state-panel state="forbidden" hint=${t("רשימת התיקים דורשת הרשאת קריאת תיקים.")}></sw-state-panel>`:this.error&&!this.cases.length?a`<sw-state-panel state="error" hint=${this.error} actionLabel=${t("נסה שוב")} @action=${()=>this.load()}></sw-state-panel>`:!this.cases.length&&(this.q||this.status!=="all")?a`<sw-state-panel icon="case" state="empty" heading=${t("לא נמצאו תיקים")} hint=${this.q?`${t("אין תיק שמתאים ל„{q}”",{q:this.q})}${this.status!=="all"?` ${t("בסטטוס {status}",{status:y[this.status]})}`:""}.`:t("אין תיקים בסטטוס {status}.",{status:y[this.status]})} actionLabel=${t("הצג את כל התיקים")} data-cases-no-match @action=${()=>{this.q="",this.setStatus("all")}}></sw-state-panel>`:this.cases.length?a`<sw-table data-cases-table .columns=${this.narrow?ls:os} .rows=${e} @row-select=${s=>b(`/investigate/cases/${s.detail.id}`)}></sw-table>`:a`<sw-state-panel icon="case" state="empty" heading=${t("אין תיקים עדיין")} hint=${t("פתח תיק מדף אירוע, מהנגן או מהמפה ההיסטורית (הוסף לתיק), או כאן.")}></sw-state-panel>`}renderApi(){const e=this.cases.map(s=>({id:s.id,title:s.title,status:s.status,owner:s.owner_username,items:s.counts.items,clips:s.counts.events+s.counts.clips,preserved:s.counts.preserved,updated:s.updated_at,tags:s.tags.join(" · "),imported:s.origin==="imported"}));return a`
      <sw-page heading=${t("תיקים")} subheading=${t("קישור להקלטה אינו שימור: ראיה נחשבת שמורה רק אחרי העתקה מאומתת מהמקליט")}>
        <sw-button slot="actions" icon="upload" data-bundle-import @click=${()=>this.pickImport()}>${t("ייבוא חבילת ראיות")}</sw-button>
        ${this.canManage?a`<sw-button slot="actions" variant="primary" icon="plus" data-case-new @click=${()=>this.creating=!0}>${t("תיק חדש")}</sw-button>`:r}
        <input type="file" accept=".zip,application/zip" hidden data-bundle-import-file @change=${s=>void this.onImportFile(s.target.files?.[0])} />
        <div class="bar" role="toolbar" aria-label=${t("סינון תיקים")}>
          ${["all","open","in_review","closed"].map(s=>a`<sw-chip ?selected=${this.status===s} aria-pressed=${String(this.status===s)} data-case-status-filter=${s} @click=${()=>this.setStatus(s)}>${s==="all"?t("הכל"):y[s]}</sw-chip>`)}
          ${this.cases.length&&!this.loading?a`<span class="count" data-case-count aria-live="polite">${t("{n} תיקים",{n:this.cases.length})}</span>`:r}
          <span class="grow"></span>
          <sw-field><input type="search" placeholder=${t("חיפוש בכותרת, תיאור ותגיות")} aria-label=${t("חיפוש תיקים")} .value=${this.q} @input=${s=>this.onQuery(s.target.value)} @keydown=${s=>{s.key==="Escape"&&this.q&&(s.stopPropagation(),this.onQuery(""))}} /></sw-field>
        </div>
        ${this.error&&this.cases.length?a`<div class="err" role="alert">${this.error}</div>`:r}
        ${this.renderList(e)}
        ${this.creating?a`<sw-dialog open heading=${t("תיק חדש")} subheading=${t("כותרת קצרה; פריטים נוספים מדפי האירוע, הנגן והמפה")} data-case-create @close=${()=>this.creating=!1}>
              <sw-field label=${t("כותרת")}><input data-case-title .value=${this.newTitle} @input=${s=>this.newTitle=s.target.value} /></sw-field>
              <sw-field label=${t("תיאור")}><textarea rows="3" .value=${this.newDesc} @input=${s=>this.newDesc=s.target.value}></textarea></sw-field>
              <sw-field label=${t("תגיות (מופרדות בפסיק)")}><input .value=${this.newTags} @input=${s=>this.newTags=s.target.value} /></sw-field>
              <sw-button slot="footer" variant="ghost" @click=${()=>this.creating=!1}>${t("ביטול")}</sw-button>
              <sw-button slot="footer" variant="primary" icon="plus" data-case-create-confirm ?disabled=${this.busy||!this.newTitle.trim()} @click=${()=>this.create()}>${t("צור תיק")}</sw-button>
            </sw-dialog>`:r}
        ${this.importOpen?this.renderImportDialog():r}
      </sw-page>
    `}render(){return T()?this.renderApi():a`
      <sw-page heading=${t("תיקים")} subheading=${t("קישור להקלטה אינו שימור: ראיה נחשבת שמורה רק אחרי העתקה מאומתת ו־hash · נתוני הדגמה")}>
        <sw-button slot="actions" variant="primary" icon="plus">${t("תיק חדש")}</sw-button>
        <sw-table .columns=${ds} .rows=${P} @row-select=${e=>b(`/investigate/cases/${e.detail.id}`)}></sw-table>
      </sw-page>
    `}};w.styles=[R`
    /* INVREST-POLISH-2331: from a tablet up the screen takes the height the shell leaves it and never scrolls; the list scrolls in its
       own box under a sticky header. A phone keeps the page scroll (the rows are cards there). */
    :host {
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      min-inline-size: 0;
    }
    sw-page {
      flex: 1;
      min-block-size: 0;
    }
    sw-table {
      flex: 0 1 auto;
      min-block-size: 0;
      --sw-table-cell-pad: 10px 14px;
    }
    @media (min-width: 768px) {
      sw-page {
        block-size: 100%;
      }
    }
    .bar {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      flex: none;
    }
    .bar sw-field {
      inline-size: 280px;
    }
    .count {
      font-size: var(--sw-fs-sm);
      color: var(--sw-text-3);
      font-variant-numeric: tabular-nums;
      margin-inline-start: 6px;
    }
    .grow {
      flex: 1;
    }
    @media (max-width: 767px) {
      .bar sw-field {
        inline-size: 100%;
        order: 3;
      }
      .bar .grow {
        display: none;
      }
    }
    .err {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-sm);
      margin-block-end: 8px;
    }
    .verdict {
      border-radius: var(--sw-r-sm);
      padding: 8px 10px;
      font-size: var(--sw-fs-sm);
      border: 1px solid var(--sw-border);
      background: var(--sw-surface-2);
    }
    .verdict[data-ok='true'] {
      border-color: var(--sw-success);
    }
    .verdict[data-ok='false'] {
      border-color: var(--sw-danger);
    }
    .kv {
      display: grid;
      grid-template-columns: max-content minmax(0, 1fr);
      gap: 3px 10px;
      font-size: var(--sw-fs-xs);
    }
    .kv > span {
      color: var(--sw-text-3);
    }
    .kv strong {
      font-weight: var(--sw-fw-medium);
      overflow-wrap: anywhere;
    }
    .files {
      max-block-size: 220px;
      overflow: auto;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-sm);
    }
    .files .r {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto;
      gap: 8px;
      align-items: center;
      padding: 4px 8px;
      font-size: var(--sw-fs-xs);
      border-block-end: 1px solid var(--sw-border);
    }
    .files .r:last-child {
      border-block-end: 0;
    }
    .files .path {
      direction: ltr;
      unicode-bidi: isolate;
      text-align: start;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-family: var(--sw-font-mono);
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    ${te}
  `,ne,re];h([d()],w.prototype,"cases",2);h([d()],w.prototype,"canManage",2);h([d()],w.prototype,"loading",2);h([d()],w.prototype,"error",2);h([d()],w.prototype,"status",2);h([d()],w.prototype,"q",2);h([d()],w.prototype,"creating",2);h([d()],w.prototype,"newTitle",2);h([d()],w.prototype,"newDesc",2);h([d()],w.prototype,"newTags",2);h([d()],w.prototype,"busy",2);h([d()],w.prototype,"canImport",2);h([d()],w.prototype,"importOpen",2);h([d()],w.prototype,"importFile",2);h([d()],w.prototype,"importReport",2);h([d()],w.prototype,"importBusy",2);h([d()],w.prototype,"importError",2);h([d()],w.prototype,"forbidden",2);h([d()],w.prototype,"narrow",2);w=h([F("investigate-cases")],w);let g=class extends q{constructor(){super(...arguments),this.bubbleSkin=new se(this),this.caseId="case-1",this.tab="details",this.data=null,this.error="",this.info="",this.busy=!1,this.tz="Asia/Jerusalem",this.noteText="",this.editing=!1,this.editTitle="",this.editDesc="",this.editTags="",this.confirmDelete=!1,this.bundles=[],this.verifyResult=null,this.cams=[],this.snapCam="",this.integrity=null,this.loadedFor="",this.pollTimer=0}updated(e){e.has("caseId")&&T()&&this.loadedFor!==this.caseId&&this.load()}disconnectedCallback(){super.disconnectedCallback(),window.clearTimeout(this.pollTimer)}async load(){const e=this.caseId;this.loadedFor=e,this.error="";try{const[s,i]=await Promise.all([we(),ze(e)]);if(this.caseId!==e)return;this.tz=s["time.zone"]??this.tz,this.data=i;const o=(await Te(e).catch(()=>({bundles:[]}))).bundles;if(this.caseId!==e||(this.bundles=o,!this.cams.length&&(this.cams=(await ve().catch(()=>({cameras:[]}))).cameras.filter(l=>l.enabled&&l.recorder_enabled!==!1),!this.snapCam&&this.cams[0]&&(this.snapCam=this.cams[0].id),this.caseId!==e)))return;window.clearTimeout(this.pollTimer),i.items.some(l=>l.preservation==="preserving")&&(this.pollTimer=window.setTimeout(()=>void this.load(),5e3))}catch(s){if(this.caseId!==e)return;this.error=$(s)}}fmt(e){return B(new Date(e),{timeZone:this.tz,seconds:!0})}async removeItem(e,s){const i=[s.kind==="clip"?t("קטע הקלטה"):s.kind==="snapshot"?t("תמונה"):s.kind==="event"?t("אירוע"):t("הערה"),s.camera_name,s.from_at?this.fmt(s.from_at):""].filter(Boolean).join(" · ");await N({heading:t("הסרת פריט מהתיק"),body:t('הפריט "{what}" יוסר מהתיק, והקובץ השמור שלו יימחק. ההקלטה במקליט נשארת.',{what:i}),confirmLabel:t("הסר מהתיק"),danger:!0,focusCancel:!0})&&await this.run(()=>Ce(e.id,s.id).then(()=>{}))}async run(e,s=""){this.busy=!0,this.error="";try{await e(),this.info=s,await this.load(),s&&setTimeout(()=>this.info="",4e3)}catch(i){this.error=$(i),i instanceof z&&i.status===409&&await this.load()}finally{this.busy=!1}}patchCase(e){const s=this.data;s&&this.run(async()=>{await Ie(s.id,{revision:s.revision,...e})})}async verify(e){if(e){this.verifyResult=null,this.busy=!0,this.error="";try{this.verifyResult=await ie(e)}catch(s){this.error=$(s)}finally{this.busy=!1}}}renderBundleCard(e){const s=this.verifyResult;return a`<sw-card heading=${t("חבילת ראיות")} subheading=${t("ZIP עם הקטעים השמורים, התמונות, ההערות, manifest עם SHA-256 לכל קובץ ודוח קריא")} data-bundle>
      ${e.can_manage?a`<sw-button size="sm" variant="primary" icon="download" data-bundle-create ?disabled=${this.busy} @click=${()=>void this.run(async()=>{await H(e.id)},t('החבילה נוצרה; פריטים שאינם עותק שמור מופיעים בה כ"לא נכללו"'))}>${t("צור חבילת ראיות")}</sw-button>`:r}
      ${this.bundles.length?a`<div class="items" style="margin-block-start:8px">${this.bundles.map(i=>a`<div class="item" data-bundle-row style="grid-template-columns:minmax(0,1fr) auto"><div class="body"><strong class="ltr">${i.name}</strong><span class="meta">${k(i.bytes)} · ${this.fmt(i.created_at)}${i.signed?` · ${t("חתום · מפתח {kid}",{kid:i.signed})}`:` · ${t("ללא חתימה")}`}</span></div><div class="acts"><a href=${Se(e.id,i.name)} download><sw-button size="sm" icon="download">${t("הורדה")}</sw-button></a></div></div>`)}</div>`:a`<div class="hint" style="margin-block-start:6px">${t("עדיין לא נוצרה חבילה לתיק הזה.")}</div>`}
      <div class="composer"><sw-field label=${t("אימות חבילה (בחר קובץ ZIP שהורד)")}><input type="file" accept=".zip,application/zip" data-bundle-verify-file @change=${i=>void this.verify(i.target.files?.[0])} /></sw-field></div>
      ${s?a`<div class="note" data-bundle-verify-result>${s.ok?`${t("החבילה אומתה: {n} קבצים תואמים ל־manifest",{n:s.files.length})}${s.case?` · ${t('תיק "{title}"',{title:s.case})}`:""}`:`${t("האימות נכשל")}${s.errors.length?`: ${s.errors.join(", ")}`:""}`}
            ${s.files.some(i=>i.status!=="ok")||s.extra.length?a`<ul class="hint" style="margin:4px 0 0;padding-inline-start:18px">${s.files.filter(i=>i.status!=="ok").map(i=>a`<li class="ltr">${i.path}: ${i.status}</li>`)}${s.extra.map(i=>a`<li class="ltr">${i}: extra</li>`)}</ul>`:r}
            ${s.signature?a`<div data-bundle-signature data-signature-trust=${s.signature.trust}>${O(s.signature)}</div>`:r}
            ${s.summary?a`<div class="hint" style="margin-block-start:4px" data-bundle-verify-summary>${s.summary}</div>`:r}
            ${s.authenticity?a`<div class="hint" style="margin-block-start:4px">${s.authenticity}</div>`:r}
          </div>`:r}
      <details class="more" data-bundle-proof><summary>${t("מה החבילה מוכיחה")}</summary><div class="hint" style="margin-block-start:6px">${t("SHA-256 מוכיח שכל קובץ לא השתנה מאז יצירת החבילה; חתימת Ed25519 על ה־manifest מוכיחה שהחבילה לא שונתה מאז הייצוא על ידי מחזיק המפתח של המתקן (integrity-at-export). אף אחד מהם אינו מוכיח את אמיתות הצילום במקור (capture authenticity), ואין כאן הצהרה על קבילות משפטית. אימות מחוץ למערכת: scripts/verify_bundle.py.")}</div></details>
    </sw-card>`}renderEvidenceLinks(e){const s=e.can_manage?()=>void this.run(async()=>{await H(e.id)},t('החבילה נוצרה; פריטים שאינם עותק שמור מופיעים בה כ"לא נכללו"')):null;return a`<evidence-links-card .caseId=${e.id} .caseTitle=${e.title} .items=${e.items} ?canManage=${e.can_manage} .tz=${this.tz} .handDelivery=${s}
      @case-changed=${()=>void this.load()}></evidence-links-card>`}async recheck(e){this.busy=!0,this.error="";try{this.integrity=await Ee(e.id)}catch(s){this.error=$(s)}finally{this.busy=!1}}renderProvenance(e){const s=e.provenance;if(e.origin!=="imported"||!s)return r;const i=A(s),o={this_confirmed:t("מהתקנה זו (מאושר בחתימה)"),this_claimed:t("לכאורה מהתקנה זו — לפי המזהה בלבד, לא מאושר בחתימה"),other:t("מהתקנה אחרת"),unknown:t("מהתקנה לא ידועה")}[i],l=this.integrity;return a`<sw-card data-case-provenance data-this-installation=${String(s.this_installation??"unknown")} data-producer=${i}>
      <div class="prov">
        <sw-icon name="shield" size=${18}></sw-icon>
        <div class="body">
          <strong data-provenance-headline>${t("יובא {where} ב־{time}; hash {match} ({n} קבצים נבדקו בייבוא)",{where:o,time:this.fmt(s.imported_at),match:s.verification.ok?t("תואם"):t("לא תואם"),n:s.verification.files})}</strong>
          <span class="meta">${t('במקור: "{title}"',{title:s.source_case.title??"—"})} · ${t("יוצא {time}",{time:s.exported_at?this.fmt(s.exported_at):"—"})}${s.exported_by_display||s.exported_by?` ${t("על ידי {name}",{name:s.exported_by_display||s.exported_by||""})}`:""} · Arx ${s.source_app_version??"?"}</span>
          <span class="meta">${t("התקנת מקור")} <span class="ltr">${s.source_installation_id??"—"}</span> · ${O({present:s.signature.present,valid:s.signature.valid,kid:s.signature.kid,known:s.signature.known,retired:s.signature.retired,trust:s.signature.trust})}</span>
          <span class="meta">${t("חבילה")} <span class="ltr" title=${s.bundle_sha256}>SHA-256 ${le(s.bundle_sha256)}</span> · ${k(s.bundle_bytes)} · ${t("יובא על ידי {name}",{name:s.imported_by??"—"})}${s.skipped_at_source?` · ${t("{n} פריטים לא נכללו כבר במקור",{n:s.skipped_at_source})}`:""}</span>
          ${l?a`<span class=${l.ok?"ok":"err"} data-case-integrity-result data-ok=${String(l.ok)}>${l.ok?l.files.length?t("בדיקה חוזרת {time}: hash תואם — {n} קבצים לא השתנו מאז הייבוא",{time:this.fmt(l.checked_at),n:l.files.length}):t("בדיקה חוזרת {time}: אין בתיק קבצים שמורים לבדוק",{time:this.fmt(l.checked_at)}):t("בדיקה חוזרת {time}: hash לא תואם — {n} מתוך {total} קבצים שונו או חסרים",{time:this.fmt(l.checked_at),n:l.files.filter(c=>c.status!=="ok").length,total:l.files.length})}</span>`:r}
          <span class="hint">${t("התאמת hash מוכיחה שהקבצים לא שונו מאז הייצוא; היא אינה מוכיחה שהצילום אמיתי. פריטים מיובאים הם לקריאה בלבד; מחיקת התיק מסירה גם את הקבצים המיובאים.")}</span>
        </div>
        <sw-button size="sm" icon="refresh" data-case-integrity ?disabled=${this.busy} @click=${()=>void this.recheck(e)}>${t("בדיקת hash חוזרת")}</sw-button>
      </div>
    </sw-card>`}renderItem(e,s){const i=e.kind==="event"?`${t("אירוע")} · ${ye[e.event?.type??"other"]??e.event?.type??""}`:e.kind==="clip"?t("קטע הקלטה"):e.kind==="snapshot"?t("תמונה"):t("הערה"),o=e.preservation,l=e.kind==="event"&&e.event?e.event.occurred_at:e.from_at,c=e.kind==="note"?a`<div class="thumb"><sw-icon name="edit" size=${18}></sw-icon></div>`:e.kind==="snapshot"&&e.file_path?a`<img class="thumb" src=${U(s.id,e.id)} alt=${t("תמונה מהמצלמה")} />`:e.imported?a`<div class="thumb"><sw-icon name=${e.file_path?"case":"bookmark"} size=${18}></sw-icon></div>`:e.kind==="event"&&e.event?.thumbnail==="ready"&&e.event_id?a`<img class="thumb" src=${xe(e.event_id)} alt="" />`:e.camera_id&&l&&ge()?a`<img class="thumb" src=${ke(e.camera_id,l)} alt="" @error=${p=>p.target.style.visibility="hidden"} />`:a`<div class="thumb"></div>`,u=e.origin;return a`<div class="item" data-case-item data-kind=${e.kind} data-preservation=${o} ?data-imported=${!!e.imported}>
      ${c}
      <div class="body">
        <div class="head"><strong>${i}</strong>${e.camera_name?a`<span>· ${e.camera_name}${e.imported?` ${t("(מצלמת המקור)")}`:""}</span>`:r}${o!=="none"?a`<sw-badge kind=${ts[o]} label=${Le[o]}></sw-badge>`:r}${e.imported?a`<sw-badge kind="historic" label=${t("מיובא · לקריאה בלבד")}></sw-badge>`:r}</div>
        ${e.from_at&&e.to_at?a`<div class="range ltr">${this.fmt(e.from_at)} → ${this.fmt(e.to_at)}</div>`:r}
        ${e.note?a`<div>${e.note}</div>`:r}
        <div class="meta">${u?`${t("במקור: {name}",{name:u.added_by??"—"})}${u.created_at?` · ${this.fmt(u.created_at)}`:""} · ${t("יובא על ידי {name}",{name:e.added_by_username})}${o==="missing"?` · ${t("הקובץ המיובא חסר בדיסק")}`:""}`:a`${e.added_by_username} · ${this.fmt(e.created_at)}${e.export?.error?` · ${t("ייצוא: {error}",{error:e.export.error})}`:""}${o==="missing"?` · ${t("לא ניתן לשמר: ההקלטה כבר לא במקליט")}`:""}`}</div>
      </div>
      <div class="acts">
        ${e.camera_id&&l&&e.kind!=="snapshot"?a`${M(be)?a`<sw-button size="sm" icon="play" @click=${()=>b("/investigate/playback",{camera:e.camera_id??"",t:l})}>${t("נגן")}</sw-button>`:r}`:r}
        ${(e.kind==="snapshot"||e.imported)&&e.file_sha256?a`<span class="meta ltr" title="SHA-256">${e.file_sha256.slice(0,12)}…</span>`:r}
        ${e.imported&&e.file_path&&e.kind!=="snapshot"?a`<a href=${U(s.id,e.id)} download data-item-file><sw-button size="sm" variant="ghost" icon="download">${t("הורדה")}</sw-button></a>`:r}
        ${e.event_id?a`${M("#/investigate/events")?a`<sw-button size="sm" variant="ghost" icon="bell" @click=${()=>b(`/investigate/events/${e.event_id}`)}>${t("אירוע")}</sw-button>`:r}`:r}
        ${s.can_manage&&e.kind!=="note"&&(o==="nvr_only"||o==="unknown")?a`<sw-button size="sm" icon="download" data-item-preserve ?disabled=${this.busy} @click=${()=>void this.run(()=>ae(s.id,e.id).then(()=>{}),t("עבודת שימור נוצרה; הפריט יסומן כשמור כשההעתקה תסתיים"))}>${t("שמור עותק")}</sw-button>`:r}
        ${e.export?.download_ready?a`<a href=${_e(e.export.id)} download><sw-button size="sm" variant="ghost" icon="download">${t("הורדה")}</sw-button></a>`:r}
        ${s.can_manage&&!e.imported?a`<sw-button size="sm" variant="ghost" iconOnly icon="close" label=${t("הסר מהתיק")} data-item-remove ?disabled=${this.busy} @click=${()=>void this.removeItem(s,e)}></sw-button>`:r}
      </div>
    </div>`}renderApi(){if(this.error&&!this.data)return a`<sw-page heading=${t("תיק")}><sw-state-panel state="error" hint=${this.error} actionLabel=${t("נסה שוב")} @action=${()=>this.load()}></sw-state-panel></sw-page>`;const e=this.data;if(!e)return a`<sw-page heading=${t("תיק")}><sw-state-panel state="loading"></sw-state-panel></sw-page>`;const s=e.counts,i=e.items.filter(p=>p.preservation==="missing").length,o=e.items.filter(p=>p.preservation==="preserving").length,l=e.items.filter(p=>p.preservation==="nvr_only"||p.preservation==="unknown").length,c=j(e.updated_at)??this.fmt(e.updated_at),u=e.can_manage&&e.status!=="closed";return a`
      <sw-page class="api" heading=${e.title} subheading=${`${y[e.status]} · ${t("בעלים: {name}",{name:e.owner_username})} · ${t("עודכן {time}",{time:c})}`} crumbs=${`${t("חקירה")} | ${t("תיקים")}`} wide>
        ${e.can_manage?a`<sw-field slot="actions"><select aria-label=${t("סטטוס")} data-case-status ?disabled=${this.busy} @change=${p=>this.patchCase({status:p.target.value})}>${Object.keys(y).map(p=>a`<option value=${p} ?selected=${p===e.status}>${y[p]}</option>`)}</select></sw-field>
              <sw-button slot="actions" icon="edit" data-case-edit @click=${()=>{this.editTitle=e.title,this.editDesc=e.description,this.editTags=e.tags.join(", "),this.editing=!0}}>${t("עריכה")}</sw-button>
              <sw-button slot="actions" variant="ghost" icon="trash" data-case-delete @click=${()=>this.confirmDelete=!0}>${t("מחיקה")}</sw-button>`:r}
        <sw-button slot="actions" variant="ghost" icon="list" @click=${()=>b("/investigate/cases")}>${t("לרשימת התיקים")}</sw-button>
        ${this.error?a`<div class="err" role="alert" data-case-error>${this.error}</div>`:r}
        ${this.info?a`<div class="ok" role="status" data-case-info>${this.info}</div>`:r}
        <div class="cols">
          <div class="col main">
            ${this.renderProvenance(e)}
            <sw-card heading=${t("ראיות והערות")} subheading=${e.checked?t("מצב השימור נבדק מול המקליט עכשיו"):t("מצב השימור לא נבדק מול המקליט")}>
              <div class="stats" data-case-stats>
                <span class="r5-well"><span class="r5-num">${s.items}</span><span class="r5-sub">${t("פריטים")}</span></span>
                <span class="r5-well" data-tone=${s.preserved?"ok":r}><span class="r5-num">${s.preserved}</span><span class="r5-sub">${t("עותקים שמורים")}</span></span>
                ${o?a`<span class="r5-well"><span class="r5-num">${o}</span><span class="r5-sub">${t("בהעתקה")}</span></span>`:r}
                ${l?a`<span class="r5-well" data-tone="warn"><span class="r5-num">${l}</span><span class="r5-sub">${t("סימנייה בלבד")}</span></span>`:r}
                ${i?a`<span class="r5-well" data-tone="bad"><span class="r5-num">${i}</span><span class="r5-sub">${t("חסרים")}</span></span>`:r}
              </div>
              ${e.items.length?a`<div class="items" data-case-items>${e.items.map(p=>this.renderItem(p,e))}</div>`:a`<div class="hint">${t("עדיין אין פריטים בתיק. הוסף מאירוע, מהנגן או מהמפה ההיסטורית (הוסף לתיק).")}</div>`}
              ${e.hidden_items?a`<div class="hint">${t("לא מוצגים {n} פריטים ממצלמות שאינן בהרשאתך.",{n:e.hidden_items})}</div>`:r}
              <div class="hint" style="margin-block-start:10px">${t("סימנייה מצביעה על ההקלטה במקליט ואינה שימור: קטע נחשב שמור רק אחרי שעבודת ייצוא העתיקה אותו (sha256 ב־manifest). קטע שהמקליט כבר מחק מוצג כחסר ולעולם לא כשמור.")}</div>
            </sw-card>
          </div>
          <div class="col side">
            ${e.description||e.tags.length?a`<sw-card heading=${t("תיאור")}>${e.description?a`<div class="desc" data-case-description>${e.description}</div>`:r}${e.tags.length?a`<div class="tags">${e.tags.map(p=>a`<sw-chip>${p}</sw-chip>`)}</div>`:r}</sw-card>`:r}
            ${u?a`<sw-card heading=${t("הוספה לתיק")} data-case-composer>
                  <div class="composer" style="margin-block-start:0"><sw-field label=${t("הערה חדשה")}><textarea rows="2" data-note-text .value=${this.noteText} @input=${p=>this.noteText=p.target.value} @keydown=${p=>{p.key==="Enter"&&(p.ctrlKey||p.metaKey)&&this.noteText.trim()&&!this.busy&&this.run(async()=>{await L(e.id,{kind:"note",note:this.noteText.trim()}),this.noteText=""})}}></textarea></sw-field><sw-button size="sm" icon="plus" data-note-add ?disabled=${this.busy||!this.noteText.trim()} @click=${()=>void this.run(async()=>{await L(e.id,{kind:"note",note:this.noteText.trim()}),this.noteText=""})}>${t("הוסף הערה")}</sw-button></div>
                  <div class="composer"><sw-field label=${t("תמונה ממצלמה לתיק (עותק שמור מיידי)")}><select aria-label=${t("מצלמה לצילום")} data-snapshot-camera @change=${p=>this.snapCam=p.target.value}>${this.cams.map(p=>a`<option value=${p.id} ?selected=${p.id===this.snapCam}>${p.name}</option>`)}</select></sw-field><sw-button size="sm" icon="camera" data-snapshot-add ?disabled=${this.busy||!this.snapCam} @click=${()=>void this.run(async()=>{await L(e.id,{kind:"snapshot",camera_id:this.snapCam})},t("התמונה נשמרה בתיק עם ה־hash שלה"))}>${t("צלם תמונה לתיק")}</sw-button></div>
                </sw-card>`:r}
            ${this.renderBundleCard(e)}
            ${this.renderEvidenceLinks(e)}
          </div>
        </div>
        ${this.editing?a`<sw-dialog open heading=${t("עריכת תיק")} data-case-edit-dialog @close=${()=>this.editing=!1}>
              <sw-field label=${t("כותרת")}><input data-edit-title .value=${this.editTitle} @input=${p=>this.editTitle=p.target.value} /></sw-field>
              <sw-field label=${t("תיאור")}><textarea rows="4" data-edit-description .value=${this.editDesc} @input=${p=>this.editDesc=p.target.value}></textarea></sw-field>
              <sw-field label=${t("תגיות (מופרדות בפסיק)")}><input .value=${this.editTags} @input=${p=>this.editTags=p.target.value} /></sw-field>
              <sw-button slot="footer" variant="ghost" @click=${()=>this.editing=!1}>${t("ביטול")}</sw-button>
              <sw-button slot="footer" variant="primary" icon="check" data-case-edit-save ?disabled=${this.busy||!this.editTitle.trim()} @click=${()=>{this.editing=!1,this.patchCase({title:this.editTitle.trim(),description:this.editDesc,tags:this.editTags.split(",").map(p=>p.trim()).filter(Boolean)})}}>${t("שמירה")}</sw-button>
            </sw-dialog>`:r}
        ${this.confirmDelete?a`<sw-dialog open heading=${t("מחיקת תיק")} subheading=${t("הפריטים בתיק יימחקו; ההקלטות במקליט והעותקים שיוצאו נשארים")} @close=${()=>this.confirmDelete=!1}>
              <sw-button slot="footer" variant="ghost" @click=${()=>this.confirmDelete=!1}>${t("ביטול")}</sw-button>
              <sw-button slot="footer" variant="danger" icon="trash" data-case-delete-confirm ?disabled=${this.busy} @click=${()=>{this.confirmDelete=!1,this.run(async()=>{await De(e.id),b("/investigate/cases")})}}>${t("מחק תיק")}</sw-button>
            </sw-dialog>`:r}
      </sw-page>
    `}render(){if(T())return this.renderApi();const e=P.find(s=>s.id===this.caseId)??P[0];return a`
      <sw-page heading=${t("סקירת אירוע")} subheading=${`${e.title} · ${t("בעלים: {name}",{name:e.owner})} · ${t("נתוני הדגמה")}`} crumbs=${t("{tr} | {tr2} | 13.09.2026 10:12 | כניסה ראשית",{tr:t("אירועים"),tr2:t("תיקים")})}>
        <sw-field slot="actions"><select aria-label=${t("סטטוס")}><option>${e.status}</option><option>${t("בבדיקה")}</option><option>${t("סגור")}</option></select></sw-field>
        <div class="wrap">
          <div class="video">
            <sw-scene kind="entrance"></sw-scene>
            <span class="stamp">2026-09-13 10:12:04</span>
            <span class="demo">${t("דמו · הקטע ינוגן מהתיק (T050)")}</span>
            <div class="bar">
              <sw-button variant="ghost" size="sm" iconOnly icon="play" label=${t("נגן")}></sw-button>
              <span class="ltr">0:00 / 0:13</span>
              <span class="track"><i></i></span>
              <sw-button variant="ghost" size="sm" iconOnly icon="back10" label=${t("אחורה")}></sw-button>
              <sw-button variant="ghost" size="sm" iconOnly icon="expand" label=${t("מסך מלא")}></sw-button>
            </div>
          </div>
          <div class="clips">
            <div class="clip on"><sw-scene kind="entrance"></sw-scene><span class="t">00:00</span></div>
            <div class="clip"><sw-scene kind="lobby"></sw-scene><span class="t">00:06</span></div>
            <div class="clip missing"><span>${t("מסדרון 10:15")}</span><sw-badge filled kind="error" label=${t("לא שמור: המקליט מחק")}></sw-badge></div>
            <div class="add"><span><sw-icon name="plus" size=${14}></sw-icon> ${t("הוסף קטע")}</span></div>
          </div>
          <sw-tabs .items=${[{id:"details",label:t("פרטים")},{id:"notes",label:t("הערות"),count:2},{id:"related",label:t("מצלמות קשורות"),count:3}]} .active=${this.tab} @change=${s=>this.tab=s.detail.id}></sw-tabs>
          ${this.tab==="details"?a`<div class="form">
                <div class="stack">
                  <sw-field label=${t("כותרת")}><input value=${e.title} /></sw-field>
                  <sw-field label=${t("תיאור")}><textarea rows="3">${t("אדם נכנס אחרי פתיחת הדלת ב־10:12. לבדוק אם מסדרון מזרחי הקליט (המצלמה מנותקת מ־07:55).")}</textarea></sw-field>
                </div>
                <div class="pills">
                  <div class="pill"><sw-icon name="calendar" size=${14}></sw-icon>13.09.2026 · 10:12</div>
                  <div class="pill"><sw-icon name="camera" size=${14}></sw-icon>${t("כניסה ראשית · לובי")}</div>
                  <div class="pill"><sw-icon name="shield" size=${14}></sw-icon>${t("2/3 ראיות שמורות · sha256")}</div>
                </div>
              </div>`:this.tab==="notes"?a`<sw-card>
                  <div class="note">${t("נראה אדם נכנס אחרי פתיחת הדלת ב־10:12.")}<small>${t("יוני · 10:40")}</small></div>
                  <div class="note">${t("לבדוק אם מסדרון מזרחי הקליט (המצלמה מנותקת מ־07:55).")}<small>${t("יוסי · 10:52")}</small></div>
                  <sw-field style="margin-block-start:8px"><textarea rows="2" placeholder=${t("הערה חדשה…")}></textarea></sw-field>
                </sw-card>`:a`<div class="clips">
                  <sw-camera-tile compact name=${t("כניסה ראשית")} state="recorded" scene="entrance"></sw-camera-tile>
                  <sw-camera-tile compact name=${t("לובי")} state="recorded" scene="lobby"></sw-camera-tile>
                  <sw-camera-tile compact name=${t("מסדרון מזרחי")} state="unknown"></sw-camera-tile>
                </div>`}
          <div class="foot">
            <sw-button icon="link">${t("שיתוף")}</sw-button>
            <sw-button variant="primary" icon="download">${t("ייצוא ראיות")}</sw-button>
          </div>
          <div class="hint">${t('Manifest: clips 2/3 · notes 2 · requested/actual ranges · timezone Asia/Jerusalem · pipeline v0.1 · sha256 לכל קובץ. Hash מוכיח התאמה לקובץ שנשמר, לא אותנטיות מאז המצלמה. "מצלמות מוצעות לחקירה" בלבד: אין קביעה שמדובר באותו אדם.')}</div>
        </div>
      </sw-page>
    `}};g.styles=[R`
    /* INVREST-POLISH-2331: the case page (server mode) is two columns from 1000 px up - the evidence list at the start, the case's
       own panel (description, adding a note or a picture, the evidence bundle) at the end - and takes exactly the height the shell
       leaves it: each column scrolls in its own box, the header actions never leave the screen. Narrower: one column, the page
       scrolls (a phone). */
    :host {
      /* COLOR-LITERAL-A-2480: the ink shadow of the text on the video, written once (the same literal) */
      --ic-ink-shadow: 0 1px 2px color-mix(in srgb, var(--sw-video-shadow-ink) 60%, transparent);
      display: flex;
      flex-direction: column;
      min-block-size: 0;
      min-inline-size: 0;
    }
    sw-page {
      flex: 1;
      min-block-size: 0;
    }
    .cols {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .cols > .col {
      display: flex;
      flex-direction: column;
      gap: 12px;
      min-inline-size: 0;
    }
    @media (min-width: 1000px) {
      sw-page.api {
        block-size: 100%;
      }
      .cols {
        flex: 1;
        min-block-size: 0;
        display: grid;
        grid-template-columns: minmax(0, 1fr) clamp(320px, 30vw, 420px);
        align-items: stretch;
      }
      .cols > .col {
        min-block-size: 0;
        overflow: auto;
        overscroll-behavior: contain;
        /* room for the cards' shadows inside the scroll box */
        padding: 2px 4px 8px;
        margin: -2px -4px 0;
      }
    }
    .stats {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-block-end: 10px;
    }
    .stats .r5-well {
      display: inline-flex;
      align-items: baseline;
      gap: 6px;
      min-block-size: 0;
      padding: 6px 10px;
    }
    .stats .r5-num {
      font-size: var(--sw-fs-lg);
    }
    details.more > summary {
      cursor: pointer;
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      margin-block-start: 8px;
      list-style-position: inside;
    }
    details.more > summary:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: var(--sw-focus-offset);
      border-radius: var(--sw-r-2xs);
    }
    /* R5-INVESTIGATE-297 loop 2: the stage is bounded by the viewport height, so the clip row, the tabs and the form stay on
       screen at 1440x900 (the form used to scroll under the fold); the column centres when the height is the limit */
    .wrap {
      max-inline-size: 860px;
      inline-size: min(100%, calc((100dvh - 470px) * 16 / 9));
      min-inline-size: min(100%, 560px);
      margin-inline: auto;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    .video {
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      box-shadow: var(--sw-shadow-3);
      color: var(--sw-on-video);
    }
    .video sw-scene {
      position: absolute;
      inset: 0;
    }
    .video .stamp {
      position: absolute;
      inset-inline-start: 12px;
      inset-block-start: 10px;
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-xs);
      direction: ltr;
      text-shadow: var(--ic-ink-shadow);
    }
    .video .demo {
      position: absolute;
      inset-inline-end: 12px;
      inset-block-start: 10px;
      font-size: var(--sw-fs-2xs);
      background: var(--sw-video-scrim);
      border-radius: var(--sw-r-2xs);
      padding: 2px 7px;
    }
    .bar {
      position: absolute;
      inset-inline: 12px;
      inset-block-end: 10px;
      display: flex;
      align-items: center;
      gap: 8px;
      background: var(--sw-video-scrim-strong);
      backdrop-filter: var(--sw-perf-blur, blur(8px));
      border-radius: var(--sw-r-pill);
      padding: 4px 10px;
      font-size: var(--sw-fs-xs);
    }
    .bar sw-button {
      --sw-text-2: var(--sw-on-video);
      --sw-text: var(--sw-on-video);
      --sw-surface-3: var(--sw-video-hover);
    }
    .bar .track {
      flex: 1;
      block-size: 4px;
      border-radius: 2px;
      background: rgba(255, 255, 255, 0.3);
      overflow: hidden;
    }
    .bar .track i {
      display: block;
      inline-size: 35%;
      block-size: 100%;
      background: var(--sw-on-video);
    }
    .clips {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 10px;
    }
    /* R5-INVESTIGATE-297: a clip is an object (shadow 2) that sinks on pointer-down; the playing one wears the accent ring */
    .clip {
      position: relative;
      aspect-ratio: 16 / 9;
      border-radius: var(--sw-r-md);
      overflow: hidden;
      cursor: pointer;
      box-shadow: var(--sw-shadow-2);
      transition: transform var(--sw-t-press) var(--sw-ease-out);
    }
    .clip:active {
      transform: scale(var(--sw-press-scale));
    }
    .clip sw-scene {
      position: absolute;
      inset: 0;
    }
    .clip.on {
      box-shadow: 0 0 0 3px var(--sw-accent), var(--sw-shadow-2);
    }
    .clip .t {
      position: absolute;
      inset-inline-start: 6px;
      inset-block-end: 5px;
      color: var(--sw-on-video);
      font-size: var(--sw-fs-2xs);
      font-family: var(--sw-font-mono);
      text-shadow: var(--ic-ink-shadow);
    }
    /* a missing clip is a danger field, not a grey hole: the name reads as a title, the reason as a filled badge */
    .clip.missing {
      background: var(--sw-danger-soft);
      box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--sw-danger) 35%, transparent);
      display: grid;
      place-items: center;
      align-content: center;
      gap: 6px;
      color: var(--sw-heading);
      font-size: var(--sw-fs-sm);
      font-weight: var(--sw-fw-semibold);
      text-align: center;
      cursor: default;
    }
    .clip.missing:active {
      transform: none;
    }
    .add {
      aspect-ratio: 16 / 9;
      border: 1.5px dashed var(--sw-border-strong);
      border-radius: var(--sw-r-sm);
      display: grid;
      place-items: center;
      color: var(--sw-accent-text);
      font-size: var(--sw-fs-xs);
      cursor: pointer;
    }
    .form {
      display: grid;
      grid-template-columns: minmax(0, 1.4fr) minmax(200px, 1fr);
      gap: 12px;
      align-items: start;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .pills {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .pill {
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 12px;
      min-block-size: 44px;
      border: 0;
      border-radius: var(--sw-r-sm);
      font-size: var(--sw-fs-md);
      font-weight: var(--sw-fw-semibold);
      color: var(--sw-heading);
      background: var(--sw-surface-2);
    }
    .pill sw-icon {
      color: var(--sw-accent);
    }
    .foot {
      display: flex;
      justify-content: flex-end;
      gap: 8px;
    }
    .items {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .item {
      display: grid;
      grid-template-columns: 112px minmax(0, 1fr) auto;
      gap: 10px;
      align-items: center;
      padding: 8px;
      border: 1px solid var(--sw-border);
      border-radius: var(--sw-r-md);
      background: var(--sw-surface);
    }
    .item[data-preservation='missing'] {
      border-color: var(--sw-danger);
    }
    .item .thumb {
      inline-size: 112px;
      aspect-ratio: 16 / 9;
      object-fit: cover;
      border-radius: var(--sw-r-xs);
      background: var(--sw-surface-3);
      display: grid;
      place-items: center;
      color: var(--sw-text-3);
    }
    .item .body {
      display: flex;
      flex-direction: column;
      gap: 3px;
      min-inline-size: 0;
      font-size: var(--sw-fs-sm);
    }
    .item .head {
      display: flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .item .range {
      font-family: var(--sw-font-mono);
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
    }
    .item .meta {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .item .acts {
      display: flex;
      gap: 4px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    .composer {
      display: flex;
      align-items: flex-end;
      gap: 8px;
      margin-block-start: 10px;
    }
    .composer sw-field {
      flex: 1;
      min-inline-size: 0;
    }
    /* the side panel is narrow: a composer's field above its button */
    .side .composer {
      flex-direction: column;
      align-items: stretch;
    }
    .side .composer sw-button {
      align-self: flex-end;
    }
    .desc {
      white-space: pre-wrap;
      font-size: var(--sw-fs-sm);
    }
    .tags {
      display: flex;
      gap: 6px;
      flex-wrap: wrap;
      margin-block-start: 6px;
    }
    ${fe}
    ${$e}
    ${te}
    @media (max-width: 767px) {
      .item {
        grid-template-columns: 1fr;
      }
      .item .thumb {
        inline-size: 100%;
      }
    }
    .note {
      padding: 8px 0;
      border-block-end: 1px solid var(--sw-border);
      font-size: var(--sw-fs-sm);
    }
    .note small {
      color: var(--sw-text-3);
      display: block;
    }
    .hint {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-3);
    }
    .prov {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      gap: 10px;
      align-items: start;
    }
    .prov > sw-icon {
      color: var(--sw-accent);
    }
    .prov .body {
      display: flex;
      flex-direction: column;
      gap: 3px;
      font-size: var(--sw-fs-sm);
      min-inline-size: 0;
    }
    .prov .meta {
      font-size: var(--sw-fs-xs);
      color: var(--sw-text-2);
      overflow-wrap: anywhere;
    }
    @media (max-width: 767px) {
      .prov {
        grid-template-columns: auto minmax(0, 1fr);
      }
      .prov > sw-button {
        grid-column: 1 / -1;
      }
      .clips {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .form {
        grid-template-columns: 1fr;
      }
    }
  `,ne,re];h([x()],g.prototype,"caseId",2);h([d()],g.prototype,"tab",2);h([d()],g.prototype,"data",2);h([d()],g.prototype,"error",2);h([d()],g.prototype,"info",2);h([d()],g.prototype,"busy",2);h([d()],g.prototype,"tz",2);h([d()],g.prototype,"noteText",2);h([d()],g.prototype,"editing",2);h([d()],g.prototype,"editTitle",2);h([d()],g.prototype,"editDesc",2);h([d()],g.prototype,"editTags",2);h([d()],g.prototype,"confirmDelete",2);h([d()],g.prototype,"bundles",2);h([d()],g.prototype,"verifyResult",2);h([d()],g.prototype,"cams",2);h([d()],g.prototype,"snapCam",2);h([d()],g.prototype,"integrity",2);g=h([F("investigate-case-detail")],g);export{g as InvestigateCaseDetail,w as InvestigateCases};
