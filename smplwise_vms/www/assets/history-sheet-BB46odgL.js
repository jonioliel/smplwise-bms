import{n as C,E as u,o as p,a as Z,z as T,A as r,b as n,f8 as N,lc as A,ld as U,c as G,b1 as k,cz as b,q as B,g as X,le as q}from"./index-BnthiMMC.js";import{l as L}from"./live-CHWCI2eL.js";import"./sw-pager-CmyogOii.js";import{F as y,g as V,h as x,I as z,s as i,i as I,o as Y,k as J,m as S,n as K,q as Q,N as M,r as ee,t as te,e as se,u as ae,v as ie}from"./shift-handover-Cr7i2sJ-.js";import{t as h,g as ne,b as re}from"./area-text-DZ-hom-5.js";var oe=Object.defineProperty,le=Object.getOwnPropertyDescriptor,c=(e,s,a,o)=>{for(var l=o>1?void 0:o?le(s,a):s,w=e.length-1,m;w>=0;w--)(m=e[w])&&(l=(o?m(s,a,l):m(l))||l);return o&&l&&oe(s,a,l),l};const O="\0event:";let d=class extends Z{constructor(){super(...arguments),this.open=!1,this.current=null,this.area=null,this.alert=null,this.tasks=[],this.start=12,this.notes="",this.carried=[],this.done=new Set,this.added=[],this.newItem="",this.rowPage=1,this.error="",this.sending=!1,this.settling=!1,this.passing=!1,this.heir="",this.drawnFrom=void 0}get perPage(){return!this.area?.team||this.short?y:window.matchMedia("(min-width: 48em) and (max-height: 50em)").matches?y-2:window.matchMedia("(max-width: 47.9375em), (max-height: 60em)").matches?y-1:y}willUpdate(e){if((e.has("current")||e.has("open"))&&this.open&&this.current&&this.current.draft.previous_id!==this.drawnFrom){const s=this.drawnFrom===void 0;this.drawnFrom=this.current.draft.previous_id,this.carried=[...this.current.draft.items],this.done=new Set([...this.done].filter(a=>this.carried.includes(a)||a.startsWith(O))),this.start=V(this.current),s&&(this.error="",this.added=this.short?[]:[...new Set(this.tasks.map(a=>x(a).slice(0,z)))].filter(a=>a&&!this.carried.includes(a)))}e.has("open")&&!this.open&&(this.drawnFrom=void 0,this.notes="",this.added=[],this.done=new Set,this.newItem="",this.error="",this.rowPage=1)}get which(){const e=this.area?.slot;return e?e.over?h("משמרת {p} נגמרה ב־{t}, ועוד לא נמסרה.",{p:e.part_name,t:e.end}):`${e.part_name}, ${e.start}–${e.end}`:""}async settle(e){if(!this.settling){this.settling=!0,this.error="";try{await e(),this.passing=!1}catch(s){this.error=T(s)||i("esError")}finally{this.settling=!1,this.dispatchEvent(new CustomEvent("alerts"))}}}mine(){const e=this.alert;return e?n`<div class="start" role="status" data-my-alert><p class="warn"><sw-icon name="bell" size="18"></sw-icon><span>${h("התראה פתוחה באחריותך: {n}",{n:e.title})}</span></p>
      <div class="keys">${e.can_pass&&e.pass_to.length?n`<sw-button size="sm" aria-expanded=${String(this.passing)} data-pass @click=${()=>{this.passing=!this.passing}}>${h("העברה לאחר")}</sw-button>`:r}
        ${e.can_done?n`<sw-button size="sm" icon="check" ?disabled=${this.settling} data-done @click=${()=>void this.settle(()=>N.done(e.notification_id))}>${h("טופל")}</sw-button>`:r}</div>
      ${this.passing?n`<div class="keys"><sw-field label=${h("העברה לאחר")}><select data-pass-to @change=${s=>{this.heir=s.target.value}}><option value="">${h("לבחור")}</option>${e.pass_to.map(s=>n`<option value=${s.user_id} ?selected=${s.user_id===this.heir}>${s.name}</option>`)}</select></sw-field>
        <sw-button ?disabled=${!this.heir||this.settling} data-pass-go @click=${()=>void this.settle(()=>N.pass(e.notification_id,this.heir))}>${h("העברה")}</sw-button></div>`:r}</div>`:r}get short(){return this.area?.site===!1}toggleDone(e,s){const a=new Set(this.done);s?a.add(e):a.delete(e),this.done=a}addItem(){const e=x(this.newItem);if(e){if(e.length>z){this.error=i("esItemLong");return}!this.added.includes(e)&&!this.carried.includes(e)&&(this.added=[...this.added,e],this.rowPage=I((this.area?.events.length??0)+this.carried.length+this.added.length,this.perPage)),this.newItem="",this.error=""}}removeAdded(e){this.added=this.added.filter(s=>s!==e),this.rowPage=Math.min(this.rowPage,I((this.area?.events.length??0)+this.carried.length+this.added.length,this.perPage))}items(){return Y([...this.carried,...this.added],[...this.done])}async send(e){e?.preventDefault();const s=this.current;if(!s||this.sending)return;const a=this.items(),o=J(this.notes,a);if(o){this.error=o==="notes"?i("esTooLong"):o==="items"?i("esTooMany",{n:S}):i("esItemLong");return}this.sending=!0,this.error="";try{await(async()=>{const l={start:K(this.start),notes:this.notes,items:a,closed:[...this.done].filter(v=>this.carried.includes(v)),previous_id:s.draft.previous_id},w=this.area?.slot,m={...this.area?.team?{team_id:this.area.team.id}:{},...w?{slot:{day:w.day,part:w.part}}:{}},_=(this.area?.events??[]).filter(v=>this.done.has(O+v.id)).map(v=>({id:v.id,revision:v.revision}));return this.short?A({...m,notes:this.notes,items:[],closed:[],previous_id:null,closed_events:_}):this.area?A({...l,...m,closed_events:_}):U(l)})(),this.dispatchEvent(new CustomEvent("sent",{bubbles:!0,composed:!0}))}catch(l){l instanceof G&&["shift_handover_moved","shift_event_changed"].includes(l.body.code)?(this.error=l.body.code==="shift_event_changed"?h("אירוע השתנה בינתיים. הרשימה נטענה מחדש."):i("esMoved"),this.dispatchEvent(new CustomEvent("moved",{bubbles:!0,composed:!0}))):this.error=T(l)||i("esError")}finally{this.sending=!1}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}render(){const e=this.current;if(!this.open||!e)return r;const s=k(["en"]),a=Date.now(),o=Q(this.start,e,a),l=this.items(),w=this.notes.length>M,m=l.length>S,v=[...ne(this.area?.events??[]).map(t=>({id:O+t.id,t:[t.title,t.place_name].filter(Boolean).join(", "),carried:t.can_close!==!1,fixed:t.can_close===!1,from:t.from_earlier_shift?h("אירוע מהמשמרת הקודמת"):h("אירוע {t}",{t:re(e.zone,t.at)})})),...this.carried.map(t=>({id:t,t,carried:!0,fixed:!1,from:h("פריט מהמסירה הקודמת")})),...this.added.map(t=>({id:t,t,carried:!1,fixed:!1,from:this.tasks.some(E=>x(E).slice(0,z)===t)?h("משימה מתוכננת"):h("נוסף עכשיו")}))],P=I(v.length,this.perPage),$=Math.min(this.rowPage,P),D=v.slice(($-1)*this.perPage,$*this.perPage),W=ee(this.start,e);return n`<sw-sheet open solid heading=${i("endShift")} @close=${()=>this.close()} data-shift-end-sheet>
      <form @submit=${t=>void this.send(t)} novalidate>
        ${this.which?n`<p class="when" data-which>${this.which}</p>`:r}${this.mine()}
        ${(this.area?.teams?.length??0)>1?n`<div class="start"><span class="lbl">${h("איזו משמרת נגמרת")}</span><sw-segmented size="sm" label=${h("איזו משמרת נגמרת")} value=${this.area?.team?.id??""} data-end-team .options=${(this.area?.teams??[]).map(t=>({value:t.id,label:t.name}))}
          @change=${t=>this.dispatchEvent(new CustomEvent("team",{detail:t.detail.value}))}></sw-segmented></div>`:r}
        ${this.short?r:n`<div class="start">
          <span class="lbl">${i("esStart")}</span>
          <sw-segmented size="sm" label=${i("esStart")} value=${String(this.start)} data-shift-start
            .options=${te(e).map(t=>({value:String(t),label:t==="since_last"?i("esSinceLast"):i("esHours",{n:t}),attrs:{"data-start":String(t)}}))}
            @change=${t=>{this.start=t.detail.value==="since_last"?"since_last":Number(t.detail.value)}}></sw-segmented>
          <p class="when" data-shift-when>${W?i("esClamped"):i("esUntilNow",{start:b(o,{timeZone:e.zone,lang:s}),dur:se(ae(o,a))})}</p>
        </div>`}
        <label class="notes">
          <span class="nh"><span class="lbl">${i("esNotes")}</span>${this.notes.length>M*.9?n`<span class="count" ?data-over=${w}>${this.notes.length}/${M}</span>`:r}</span>
          <textarea dir="auto" .value=${L(this.notes)} placeholder=${i("esNotesPh")} aria-invalid=${w?"true":"false"} data-shift-notes
            @input=${t=>{this.notes=t.target.value}}></textarea>
        </label>
        ${this.area?.team&&!this.short?n`<p class="when" data-team-reads>${h("גם צוות {t} יקרא את ההערות.",{t:this.area.team.name})}</p>`:r}
        <div class="items" role="group" aria-labelledby="es-items-h" data-shift-items data-rows=${v.length} data-row-page=${$}>
          <div class="ih">
            <span class="lbl" id="es-items-h">${i("itemsTitle")}</span>
            ${P>1?n`<sw-pager .page=${$} .pages=${P} data-shift-rows-pager @page-change=${t=>{this.rowPage=t.detail.page}}></sw-pager>`:r}
          </div>
          ${D.length?n`<ul data-shift-rows>${D.map(t=>t.carried?n`<li data-carried ?data-done=${this.done.has(t.id)} title=${t.t}>
                  <sw-checkbox .checked=${this.done.has(t.id)} label=${t.t} data-item=${t.id}
                    @change=${E=>this.toggleDone(t.id,E.detail.checked)}></sw-checkbox>
                  <span class="tag">${this.done.has(t.id)?`${i("esDone")} · `:""}${t.from}</span></li>`:t.fixed?n`<li data-open title=${t.t}><span class="t" dir="auto">${t.t}</span><span class="tag">${t.from}</span></li>`:n`<li data-added title=${t.t}><span class="t" dir="auto">${t.t}</span><span class="tag">${t.from}</span>
                  <sw-button size="sm" variant="ghost" icon="trash" iconOnly label=${i("esRemove",{t:t.t})} data-remove=${t.t}
                    @click=${()=>this.removeAdded(t.t)}></sw-button></li>`)}</ul>`:this.short?n`<p class="when">${h("אין אירועים פתוחים.")}</p>`:r}
          ${this.short?r:n`<div class="add">
            <input class="new" dir="auto" type="text" maxlength=${z} .value=${L(this.newItem)} placeholder=${i("esNew")} aria-label=${i("esNew")} data-shift-new-item
              @input=${t=>{this.newItem=t.target.value}}
              @keydown=${t=>{t.key==="Enter"&&(t.preventDefault(),this.addItem())}} />
            <sw-button icon="plus" ?disabled=${!x(this.newItem)||m} data-shift-add @click=${()=>this.addItem()}>${i("esAdd")}</sw-button>
          </div>`}
        </div>
        ${this.area?.next_people.length?n`<p class="when" data-shift-next>${h("המשמרת הבאה: {n}",{n:this.area.next_people.join(", ")})}</p>`:r}
        ${this.area?.team?n`<p class="when">${h("ההתראות ממשיכות להגיע לעובדי המשמרת עד שעת הסיום שבלוח.")}</p>`:r}
      </form>
      <div class="foot" slot="footer">
        <span class="msg" role="alert">${this.error||(m?i("esTooMany",{n:S}):"")}</span>
        <sw-button data-shift-cancel @click=${()=>this.close()}>${i("esCancel")}</sw-button>
        <sw-button variant="primary" data-shift-submit ?disabled=${this.sending||w||m} @click=${()=>void this.send()}>${i("esSubmit")}</sw-button>
      </div>
    </sw-sheet>`}};d.styles=C`
    :host { display: contents; }
    form { display: grid; gap: var(--sw-s-4); }
    .start { display: grid; gap: var(--sw-s-2); }
    .warn { margin: 0; display: flex; align-items: center; gap: var(--sw-s-2); font-size: var(--sw-fs-sm); color: var(--sw-warning-text); }
    .warn sw-icon { flex: none; }
    .keys { display: flex; align-items: end; gap: var(--sw-s-2); }
    .keys sw-field { flex: 1; min-inline-size: 0; }
    .lbl { font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-heading); }
    .when { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); font-variant-numeric: tabular-nums; }
    label.notes { display: grid; gap: var(--sw-s-2); }
    /* the counter sits on the label's row (it appears only near the limit), never a line of its own */
    .nh { display: flex; align-items: baseline; gap: var(--sw-s-2); min-inline-size: 0; }
    .nh .lbl { flex: 1; min-inline-size: 0; }
    textarea, input.new {
      font: inherit; font-size: var(--sw-fs-base); color: var(--sw-text); background: var(--sw-surface); border: thin solid var(--sw-border-strong);
      border-radius: var(--sw-r-md); padding: var(--sw-s-2) var(--sw-s-3); box-sizing: border-box; inline-size: 100%;
    }
    /* a fixed height (review M3): the sheet never grows with the notes */
    textarea { block-size: 7.5rem; resize: none; line-height: 1.5; }
    textarea:focus-visible, input.new:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    textarea[aria-invalid='true'] { border-color: var(--sw-danger); }
    .count { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-3); font-variant-numeric: tabular-nums; }
    .count[data-over] { color: var(--sw-danger-text); }
    .items { display: grid; gap: var(--sw-s-2); min-inline-size: 0; }
    .ih { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-ctl-h-md); }
    .ih .lbl { flex: 1; min-inline-size: 0; }
    ul { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
    li { display: flex; align-items: center; gap: var(--sw-s-2); min-block-size: var(--sw-s-10); padding: var(--sw-s-1) var(--sw-s-3); box-sizing: border-box; border-radius: var(--sw-r-md); background: var(--sw-surface-2); min-inline-size: 0; }
    /* a row is at most two lines: the page holds FORM_ROWS rows whatever their length (the whole text is the row's title) */
    li .t, li sw-checkbox::part(label) { overflow-wrap: anywhere; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
    li .t { flex: 1; min-inline-size: 0; color: var(--sw-text); }
    li[data-done] .t { color: var(--sw-text-3); text-decoration: line-through; }
    li sw-checkbox { flex: 1; min-inline-size: 0; }
    li .tag { flex: none; font-size: var(--sw-fs-xs); color: var(--sw-text-3); white-space: nowrap; }
    .add { display: flex; gap: var(--sw-s-2); align-items: center; }
    .add input { flex: 1; min-inline-size: 0; min-block-size: var(--sw-s-10); }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot .msg { flex: 1; min-inline-size: 0; font-size: var(--sw-fs-sm); color: var(--sw-danger-text); }
    /* density step (gate 2640r1): a short window takes the compact layout - a phone's bottom sheet (88 %) and the centred sheet of a
       1024 x 768 tablet or a 1366 x 768 laptop (86vh = 660 px) hold the worst case (2,000 characters, a page of five two-line rows,
       the start choice) without scrolling; a tall window keeps the roomy one */
    @media (max-width: 47.9375em), (max-height: 60em) {
      form { gap: var(--sw-s-2); }
      .start > .lbl { display: none; }
      textarea { block-size: 5rem; }
      label.notes, .items { gap: var(--sw-s-1); }
      li { padding-block: calc(var(--sw-s-1) / 2); }
    }
  `;c([u({type:Boolean,reflect:!0})],d.prototype,"open",2);c([u({attribute:!1})],d.prototype,"current",2);c([u({attribute:!1})],d.prototype,"area",2);c([u({attribute:!1})],d.prototype,"alert",2);c([u({attribute:!1})],d.prototype,"tasks",2);c([p()],d.prototype,"start",2);c([p()],d.prototype,"notes",2);c([p()],d.prototype,"carried",2);c([p()],d.prototype,"done",2);c([p()],d.prototype,"added",2);c([p()],d.prototype,"newItem",2);c([p()],d.prototype,"rowPage",2);c([p()],d.prototype,"error",2);c([p()],d.prototype,"sending",2);c([p()],d.prototype,"settling",2);c([p()],d.prototype,"passing",2);c([p()],d.prototype,"heir",2);d=c([B("shift-end-sheet")],d);const de=C`
  .hv { display: grid; gap: var(--sw-s-3); min-inline-size: 0; align-content: start; }
  .hv-meta { display: flex; align-items: center; gap: var(--sw-s-2); flex-wrap: wrap; min-inline-size: 0; }
  .hv-who { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); min-inline-size: 0; overflow-wrap: anywhere; }
  .hv-when { color: var(--sw-text-2); font-size: var(--sw-fs-sm); font-variant-numeric: tabular-nums; }
  .hv-state {
    display: inline-flex; align-items: center; gap: var(--sw-s-1); border-radius: var(--sw-r-pill); padding: 0 var(--sw-s-2);
    font-size: var(--sw-fs-state); font-weight: var(--sw-fw-semibold); line-height: 1.7; white-space: nowrap; margin-inline-start: auto;
  }
  .hv-state[data-state='waiting'] { background: var(--sw-warning-soft); color: var(--sw-warning-text); }
  .hv-state[data-state='read'] { background: var(--sw-success-soft); color: var(--sw-success-text); }
  .hv-notes { margin: 0; white-space: pre-line; overflow-wrap: anywhere; color: var(--sw-text); line-height: 1.5; }
  .hv-notes[data-empty] { color: var(--sw-text-3); }
  .hv[data-clamp] .hv-notes { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-lines, 6); line-clamp: var(--hv-lines, 6); overflow: hidden; }
  .hv-h { margin: 0; font-size: var(--sw-fs-sm); font-weight: var(--sw-fw-semibold); color: var(--sw-text-2); }
  .hv-items { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-1); }
  .hv-items li { display: flex; gap: var(--sw-s-2); align-items: baseline; min-inline-size: 0; overflow-wrap: anywhere; }
  .hv-items li::before { content: ''; flex: none; inline-size: var(--sw-s-2); block-size: var(--sw-s-2); border-radius: 50%; background: var(--sw-warning); transform: translateY(-0.1em); }
  .hv[data-clamp] .hv-items li span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 1; line-clamp: 1; overflow: hidden; }
  .hv-more, .hv-closed, .hv-reads { margin: 0; font-size: var(--sw-fs-sm); color: var(--sw-text-2); }
  .hv-reads .who { color: var(--sw-text); }
  .hv[data-clamp] .hv-reads { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
  /* a page of the history's detail: the text was cut to fit (textPages / itemPages); the clamp is only the safety net */
  .hv[data-page] .hv-notes { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-page-lines, 16); line-clamp: var(--hv-page-lines, 16); overflow: hidden; }
  .hv[data-page] .hv-items li span { display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: var(--hv-page-lines, 16); line-clamp: var(--hv-page-lines, 16); overflow: hidden; }
`;function he(e,s,a,o){return Math.abs(Date.parse(e)-Date.parse(s))<20*36e5?X(e,{timeZone:a}):b(e,{timeZone:a,lang:o})}function H(e,s){const a=k(["en"]);return n`<p class="hv-reads" data-reads>${i("readsLabel")}: ${e.reads.map((o,l)=>n`${l?" · ":""}<span class="who" dir=${o.me?r:"auto"} data-reader>${o.me?i("meInList"):o.name}</span>
    <bdi>${he(o.at,e.created_at,s,a)}</bdi>`)}</p>`}function R(e,s){const a=k(["en"]);return n`<div class="hv-meta">
    <span class="hv-who" dir=${e.author.me?r:"auto"} data-author>${e.author.me?i("me"):e.author.name}</span>
    <span class="hv-when" data-created><bdi>${b(e.created_at,{timeZone:s,lang:a})}</bdi></span>
    <span class="hv-state" data-state=${e.state}>${e.state==="read"?i("stRead"):i("stWaiting")}</span>
  </div>`}function j(e){return e.closed.length?n`<p class="hv-closed" data-closed>${e.closed.length===1?i("closedOne"):i("closedN",{n:e.closed.length})}</p>`:r}function ce(e,s,a,o){return n`<div class="hv" data-page data-handover=${e.id}>
    ${R(e,s)}
    ${a.notes!==null?n`${a.notesCont?n`<h4 class="hv-h" data-cont>${i("notesCont")}</h4>`:r}
          <p class="hv-notes" ?data-empty=${!a.notes} dir=${a.notes?"auto":r} data-notes>${a.notes||i("noNotes")}</p>`:r}
    ${a.items?n`<h4 class="hv-h">${i("itemsTitle")}</h4>
          <ul class="hv-items" data-items>${a.items.map(l=>n`<li><span dir="auto">${l}</span></li>`)}</ul>`:r}
    ${o?j(e):r}
    ${o&&e.reads.length?H(e,s):r}
  </div>`}function ze(e,s,a={}){const o=e.items.slice(0,a.maxItems??4);return n`<div class="hv" data-clamp data-handover=${e.id}>
    ${R(e,s)}
    <p class="hv-notes" ?data-empty=${!e.notes} dir=${e.notes?"auto":r} data-notes>${e.notes||i("noNotes")}</p>
    ${e.items.length&&!o.length?n`<p class="hv-h" data-count>${i("itemsTitle")}: ${e.items.length}</p>`:e.items.length?n`<h4 class="hv-h">${i("itemsTitle")}</h4>
          <ul class="hv-items" data-items>${o.map(l=>n`<li><span dir="auto">${l}</span></li>`)}</ul>
          ${e.items.length>o.length?n`<p class="hv-more" data-more>${i("moreItems",{n:e.items.length-o.length})}</p>`:r}`:r}
    ${a.brief?r:n`${j(e)}
    ${e.reads.length?H(e,s):r}`}
  </div>`}function F(e,s){const a=k(["en"]);return`${b(e.window.from,{timeZone:s,lang:a})} – ${b(e.window.to,{timeZone:s,lang:a})}`}var pe=Object.defineProperty,we=Object.getOwnPropertyDescriptor,f=(e,s,a,o)=>{for(var l=o>1?void 0:o?we(s,a):s,w=e.length-1,m;w>=0;w--)(m=e[w])&&(l=(o?m(s,a,l):m(l))||l);return o&&l&&pe(s,a,l),l};const me=6,ve={chars:36,lines:14},ge={chars:70,lines:14},fe="(max-width: 47.9375em)";let g=class extends Z{constructor(){super(...arguments),this.open=!1,this.data=null,this.error="",this.page=1,this.chosen=null,this.detailPart=1}willUpdate(e){e.has("open")&&this.open&&(this.page=1,this.chosen=null,this.load())}zone(){return this.data?.zone??""}async load(){this.error="";try{this.data=await q(this.page,me)}catch(e){this.error=T(e)||i("loadError")}}close(){this.dispatchEvent(new CustomEvent("close",{bubbles:!0,composed:!0}))}pages(e){const s=typeof window.matchMedia=="function"&&window.matchMedia(fe).matches;return ie(e.notes,e.items,s?ve:ge)}openDetail(e){this.chosen=e,this.detailPart=1}itemsText(e){return e===0?i("hItemsZero"):e===1?i("hItemsOne"):i("hItemsN",{n:e})}body(){if(this.error)return n`<sw-state-panel compact state="error" heading=${i("loadError")} hint=${this.error} actionLabel=${i("retry")} @action=${()=>void this.load()}></sw-state-panel>`;if(!this.data)return n`<sw-state-panel compact state="loading"></sw-state-panel>`;if(this.chosen){const e=this.chosen,s=this.pages(e),a=Math.min(this.detailPart,s.length);return n`<div class="detail" data-history-detail=${e.id} data-part=${a} data-parts=${s.length}>
        <div class="span"><bdi>${F(e,this.zone())}</bdi></div>
        ${ce(e,this.zone(),s[a-1],a===s.length)}
      </div>`}return this.data.handovers.length?n`<ul class="list" data-history-list>${this.data.handovers.map(e=>n`<li>
      <button class="row" type="button" data-history-row=${e.id} @click=${()=>this.openDetail(e)}>
        <span class="top"><span class="span"><bdi>${F(e,this.zone())}</bdi></span>
          <span class="who" dir=${e.author.me?r:"auto"}>${e.author.me?i("me"):e.author.name}</span>
          <span class="hv-state" data-state=${e.state}>${e.state==="read"?i("stRead"):i("stWaiting")}</span></span>
        <span class="line"><span class="n" dir=${e.notes?"auto":r}>${e.notes.split(`
`)[0]||i("noNotes")}</span><span class="c">${this.itemsText(e.items.length)}</span></span>
      </button></li>`)}</ul>`:n`<sw-state-panel icon="history" compact state="empty" heading=${i("emptyHandover")}></sw-state-panel>`}foot(){if(this.chosen){const s=this.chosen,a=this.pages(s).length;return n`<div class="foot" slot="footer">
        <sw-button icon="list" iconOnly label=${i("hBack")} data-history-back @click=${()=>{this.chosen=null}}></sw-button>
        ${a>1?n`<sw-pager .page=${Math.min(this.detailPart,a)} .pages=${a} data-history-parts @page-change=${o=>{this.detailPart=o.detail.page}}></sw-pager>`:r}
        <span class="sp"></span>
        ${s.summary_available?n`<sw-button variant="primary" data-history-show @click=${()=>this.dispatchEvent(new CustomEvent("show-summary",{detail:s,bubbles:!0,composed:!0}))}>${i("hShow")}</sw-button>`:r}
      </div>`}const e=this.data?.pages??1;return n`<div class="foot" slot="footer">
      ${e>1?n`<sw-pager .page=${this.page} .pages=${e} data-history-pager @page-change=${s=>{this.page=s.detail.page,this.load()}}></sw-pager>`:r}
      <span class="sp"></span>
      <sw-button data-history-close @click=${()=>this.close()}>${i("hClose")}</sw-button>
    </div>`}render(){return this.open?n`<sw-sheet open wide heading=${i("hTitle")} @close=${()=>this.close()} data-shift-history>${this.body()}${this.foot()}</sw-sheet>`:r}};g.styles=[de,C`
    :host { display: contents; }
    ul.list { list-style: none; margin: 0; padding: 0; display: grid; gap: var(--sw-s-2); }
    button.row {
      all: unset; box-sizing: border-box; inline-size: 100%; display: grid; gap: var(--sw-s-1); padding: var(--sw-s-2) var(--sw-s-3);
      border-radius: var(--sw-r-md); background: var(--sw-surface-2); cursor: pointer; min-block-size: var(--sw-s-10);
      transition: background-color var(--sw-t-fast) var(--sw-ease), transform var(--sw-t-fast) var(--sw-ease);
    }
    button.row:focus-visible { outline: var(--sw-focus-w) solid var(--sw-focus); outline-offset: var(--sw-focus-offset); }
    button.row:active { transform: scale(0.99); }
    @media (hover: hover) and (pointer: fine) { button.row:hover { background: var(--sw-surface-3); } }
    .top { display: flex; align-items: center; gap: var(--sw-s-2); min-inline-size: 0; }
    .span { font-weight: var(--sw-fw-semibold); color: var(--sw-heading); font-variant-numeric: tabular-nums; }
    .who { color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .line { display: flex; gap: var(--sw-s-2); color: var(--sw-text-2); font-size: var(--sw-fs-sm); min-inline-size: 0; }
    .line .n { flex: 1; min-inline-size: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .line .c { flex: none; }
    .detail { display: grid; gap: var(--sw-s-3); }
    .detail .span { font-size: var(--sw-fs-lg); }
    .detail .hv { --hv-page-lines: 16; }
    .foot { display: flex; align-items: center; gap: var(--sw-s-2); inline-size: 100%; }
    .foot .sp { flex: 1; }
  `];f([u({type:Boolean,reflect:!0})],g.prototype,"open",2);f([p()],g.prototype,"data",2);f([p()],g.prototype,"error",2);f([p()],g.prototype,"page",2);f([p()],g.prototype,"chosen",2);f([p()],g.prototype,"detailPart",2);g=f([B("shift-history-sheet")],g);export{de as a,ze as h};
