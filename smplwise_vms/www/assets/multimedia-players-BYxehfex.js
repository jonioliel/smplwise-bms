import{b7 as q,dE as U,n as H,E as K,o as D,a as J,bb as V,A as d,b3 as h,b as i,dg as F,q as G,K as Y,cm as Z,O as R,eC as Q,ex as W,aZ as X,cn as A,ck as ee,c as te,z as se,N as ae,at as L,e9 as j,de as ie,jd as re,je as oe,jf as ne,jg as le,ea as de,ec as ce}from"./index-BnthiMMC.js";import"./media-player-card-gkDauS91.js";import{r as pe,p as he}from"./media-group-dialog-CZD0mNmH.js";import{m as T}from"./media-player-panel-CYvnIgZD.js";import{K as me,b as ue}from"./media-screens-BZhwasSP.js";import{p as x,y as ve,e as be,z as C,G as ge,r as fe,U as B}from"./media-players-C9kFnXw9.js";import{g as $e,m as c,n as y}from"./media-now-CVhNqglx.js";import"./multimedia-edit-panel-Li4aS9sK.js";import"./sw-pager-CmyogOii.js";import{P as ye}from"./page-fit-CrWcEbz1.js";import{f as we,m as I,t as ke,s as xe,u as ze,o as _e}from"./multimedia-base-CstO03Ma.js";import{a as Pe,m as Oe}from"./media-page-Byr3Y3IJ.js";import{i as v,j as M,k as z,l as Se,m as Ce,t as Ee,w as Fe,n as De,r as Re,o as _,q as E,u as Ae,U as $,v as Le,x as N,y as je}from"./multimedia-players-layout-CyjsMVWy.js";import{t as s}from"./media-KPRejcfV.js";import"./sw-logo-art-PLtEZJxU.js";import"./ha-DQ_KA2Jw.js";import"./media-remote-keys-C3wZ00IH.js";import"./long-lists-B3Me5_aQ.js";import"./devices-BxNdkS9k.js";import"./entity-label-i0goxXrS.js";import"./lead-reserve-BJSvf7xq.js";var Te=Object.defineProperty,Be=Object.getOwnPropertyDescriptor,P=(e,t,r,a)=>{for(var o=a>1?void 0:a?Be(t,r):t,l=e.length-1,n;l>=0;l--)(n=e[l])&&(o=(a?n(t,r,o):n(o))||o);return a&&o&&Te(t,r,o),o};let b=class extends J{constructor(){super(...arguments),this.device=null,this.pending=new Set,this.note="",this.throttle=new me,this.ticker=0,this.timers=[]}connectedCallback(){super.connectedCallback(),V(this)}disconnectedCallback(){super.disconnectedCallback(),window.clearInterval(this.ticker),this.ticker=0;for(const e of this.timers)window.clearTimeout(e);this.timers=[]}updated(){const e=this.device,t=!!e&&e.live.play==="playing"&&!!e.live.now.duration_s&&e.live.now.kind!=="station";t&&!this.ticker?this.ticker=window.setInterval(()=>this.requestUpdate(),1e3):!t&&this.ticker&&(window.clearInterval(this.ticker),this.ticker=0)}async send(e,t){const r=this.device;if(!r||!x(r,t)||this.pending.has(e)||!this.throttle.take())return;this.note="";const a=new Set(this.pending);a.add(e),this.pending=a;const o=await pe(r.key,t),l=new Set(this.pending);l.delete(e),this.pending=l,(o.outcome==="not_confirmed"||o.outcome==="refused")&&(this.note=o.message,this.timers.push(window.setTimeout(()=>this.note="",6e3))),this.dispatchEvent(new CustomEvent("media-changed",{detail:{key:r.key,outcome:o.outcome},bubbles:!0,composed:!0}))}render(){const e=this.device;if(!e)return d;const t=he(e),r=e.live.now,a=t.playing,o=t.kind==="station"?null:ve(r,a,Date.now()),l=r.duration_s??null,n=o!==null&&l?Math.max(0,Math.min(100,o/l*100)):0,u=e.live.volume.level??0,S=be(e),w=e.can.control,f=k=>()=>void this.send(k,{command:"transport",action:k}),p=e.live.group.role==="leader"?e.live.group.member_keys.length+1:0,m=t.artwork?ue(t.artwork):"";return i`<section class="hero" style=${`--a1:${t.a1};--a2:${t.a2}`} aria-label=${`${h("מתנגן עכשיו")} · ${e.name}`} data-now-hero=${e.key} data-playing=${String(a)}>
      <div class="bg" style=${m?`background-image:url("${m}")`:d}></div>
      <div class="veil"></div>
      <div class="in">
        <div class="art">${m?i`<img src=${m} alt="" />`:$e(t.glyph)}</div>
        <div class="meta">
          <div class="chips">
            <span class="chip">${c(e.kind==="player"?"media":"speaker")}${y(e.area_name||e.name)}</span>
            ${p?i`<span class="chip">${c("group")}${h("{n} חדרים",{n:p})}</span>`:d}
          </div>
          <div class="ttl" data-now-title>${y(r.title||t.line||e.name)}</div>
          ${r.artist||r.album?i`<div class="sub">${y([r.artist,r.album].filter(Boolean).join(" · "))}</div>`:d}
          ${this.note?i`<div class="bad" role="status">${this.note}</div>`:d}
        </div>
        <div class="bar">
          ${t.kind==="station"?i`<span class="live"><i></i>${h("שידור חי")}</span><span class="tr"></span><span></span>`:i`<span>${o!==null?T(o):"–:––"}</span><span class="tr" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow=${Math.round(n)} style=${`--p:${n}%`}><i></i></span><span>${l?T(l):"–:––"}</span>`}
        </div>
        <div class="keys">
          ${w?i`<span class="tp" role="group" aria-label=${h("ניגון")}>
                <button type="button" class="k" aria-label=${h("הקודם")} ?disabled=${!x(e,{command:"transport",action:"previous"})} @click=${f("previous")}>${c("prev")}</button>
                <button type="button" class=${F({k:!0,main:!0})} aria-label=${a?h("השהה"):h("נגן")} ?disabled=${!x(e,{command:"transport",action:"play_pause"})||this.pending.has("play_pause")} @click=${f("play_pause")}>${c(a?"pause":"play")}</button>
                <button type="button" class="k" aria-label=${h("הבא")} ?disabled=${!x(e,{command:"transport",action:"next"})} @click=${f("next")}>${c("next")}</button>
              </span>`:d}
          ${w&&e.caps.volume_set?i`<sw-pill class="vol" variant="slider" icon="volume" label=${h("עוצמה")} .state=${`${u}%${e.live.volume.muted?` · ${h("מושתק")}`:""}`} .value=${u/100} on keep-text fill-color="var(--sw-accent-soft)" ?unavailable=${this.pending.has("volume")}
                @toggle=${()=>void this.send("mute",{command:"mute",muted:!e.live.volume.muted})} @change=${k=>void this.send("volume",{command:"volume_set",level:Math.max(0,Math.min(S??100,Math.round(k.detail.value*100)))})}></sw-pill>`:d}
        </div>
      </div>
    </section>`}};b.styles=[q,H`
    ${U}
    .hero {
      position: relative;
      isolation: isolate;
      overflow: hidden;
      border-radius: var(--sw-r-xl);
      background: linear-gradient(135deg, var(--a1), var(--a2));
      color: var(--sw-text);
      container-type: inline-size;
    }
    .bg {
      position: absolute;
      inset: -12%;
      z-index: 0;
      background-size: cover;
      background-position: center;
      filter: blur(28px) saturate(1.4);
      opacity: 0.9;
    }
    .veil {
      position: absolute;
      inset: 0;
      z-index: 1;
      background: rgba(var(--sw-sheet-rgb), 0.62);
    }
    .in {
      position: relative;
      z-index: 2;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr);
      grid-template-areas: 'art meta' 'art bar' 'art keys';
      gap: 10px 20px;
      align-items: center;
      padding: 18px 20px;
    }
    .art {
      grid-area: art;
      inline-size: 180px;
      block-size: 180px;
      border-radius: var(--sw-r-lg);
      overflow: hidden;
      position: relative;
      background: linear-gradient(135deg, var(--a1), var(--a2));
      display: grid;
      place-items: center;
      color: var(--sw-on-video);
      font-size: 56px;
      box-shadow: var(--sw-shadow-2);
    }
    .art img {
      position: absolute;
      inset: 0;
      inline-size: 100%;
      block-size: 100%;
      object-fit: cover;
    }
    .meta {
      grid-area: meta;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .chips {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
    }
    .chip {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-block-size: 36px;
      padding-inline: 12px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-layer);
      font-size: var(--sw-fs-xs);
      font-weight: var(--sw-fw-semibold);
      white-space: nowrap;
    }
    .ttl {
      font-size: var(--sw-fs-2xl);
      font-weight: var(--sw-fw-bold);
      line-height: 1.2;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      unicode-bidi: plaintext;
      text-align: start;
    }
    .sub {
      color: var(--sw-text-2);
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      unicode-bidi: plaintext;
      text-align: start;
    }
    .bad {
      color: var(--sw-danger-text);
      font-size: var(--sw-fs-xs);
    }
    /* the progress: LTR like every timeline */
    .bar {
      grid-area: bar;
      direction: ltr;
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: 10px;
      font-size: var(--sw-fs-xs);
      font-variant-numeric: tabular-nums;
      color: var(--sw-text-2);
    }
    .bar .tr {
      block-size: 6px;
      border-radius: var(--sw-r-pill);
      background: var(--sw-layer);
      overflow: hidden;
    }
    .bar .tr i {
      display: block;
      block-size: 100%;
      inline-size: var(--p, 0%);
      background: var(--sw-text);
      border-radius: var(--sw-r-pill);
    }
    .bar .live {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-weight: var(--sw-fw-bold);
    }
    .bar .live i {
      inline-size: 8px;
      block-size: 8px;
      border-radius: 50%;
      background: var(--sw-danger);
    }
    .keys {
      grid-area: keys;
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .tp {
      direction: ltr;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      flex: none;
    }
    .k {
      inline-size: 52px;
      block-size: 52px;
      min-inline-size: 44px;
      min-block-size: 44px;
      border: 0;
      border-radius: 50%;
      background: var(--sw-layer);
      color: var(--sw-text);
      display: grid;
      place-items: center;
      cursor: pointer;
      font-size: var(--sw-fs-2xl);
      padding: 0;
      transition: transform var(--sw-t-press) var(--sw-ease);
    }
    .k.main {
      inline-size: 60px;
      block-size: 60px;
      background: var(--sw-text);
      color: var(--sw-bg);
      font-size: var(--sw-fs-3xl);
    }
    .k:active {
      transform: scale(0.94);
    }
    .k[disabled] {
      opacity: 0.4;
      cursor: default;
    }
    .k:focus-visible {
      outline: var(--sw-focus-w) solid var(--sw-focus);
      outline-offset: 2px;
    }
    sw-pill.vol {
      flex: 1 1 200px;
      min-inline-size: 0;
      --pill-base: var(--sw-layer);
    }
    /* a narrow panel stacks: the art on top, centred */
    @container (max-width: 560px) {
      .in {
        grid-template-columns: minmax(0, 1fr);
        grid-template-areas: 'art' 'meta' 'bar' 'keys';
        justify-items: center;
        text-align: center;
        padding: 16px;
      }
      .art {
        inline-size: min(180px, 48cqw);
        block-size: min(180px, 48cqw);
      }
      .meta {
        inline-size: 100%;
        align-items: center;
      }
      .chips {
        justify-content: center;
      }
      .bar,
      .keys {
        inline-size: 100%;
      }
      .keys {
        justify-content: center;
      }
    }
    @supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px))) {
      .veil {
        background: rgba(var(--sw-sheet-rgb), 0.78);
      }
    }
    @media (prefers-reduced-transparency: reduce) {
      .bg {
        display: none;
      }
      .veil {
        background: var(--sw-surface-solid);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .k {
        transition: none;
      }
    }
  `];P([K({attribute:!1})],b.prototype,"device",2);P([D()],b.prototype,"pending",2);P([D()],b.prototype,"note",2);b=P([G("media-now-hero")],b);var Ie=Object.defineProperty,Me=Object.getOwnPropertyDescriptor,O=(e,t,r,a)=>{for(var o=a>1?void 0:a?Me(t,r):t,l=e.length-1,n;l>=0;l--)(n=e[l])&&(o=(a?n(t,r,o):n(o))||o);return a&&o&&Ie(t,r,o),o};const Ne="/multimedia/players",qe=(e,t)=>JSON.stringify(e)===JSON.stringify(t);let g=class extends we{constructor(){super(...arguments),this.playerKey="",this.filters=v,this.path=Ne,this.tab="players",this.editEntry={id:"multimedia-players-layout",label:s("עריכת מסך הנגנים")},this.noFilter=v,this.panelParam="player",this.skin=new Y(this),this.fit=new ye(this,()=>this.renderRoot.querySelector(".scr"),()=>!this.editing),this.onRegionScroll=e=>{const t=e.currentTarget;t.classList.toggle("scrolled",t.scrollTop>2)}}nowPlaying(){const e=this.devices.filter(t=>t.live.group.role!=="member");return e.find(t=>Z(t))??e.find(t=>t.live.power==="on"&&t.live.play==="paused")??null}atConnect(){this.filters=M(R().params),this.wantsEdit=R().params.get("edit")==="1"}syncPair(){const e=this.filters,t=this.devices.filter(o=>z([o],{...v,floor:e.floor}).length),r=C(t);!this.editing&&this.phase==="ready"&&this.devices.length>0&&this.roomsAsDropdown(r.length+1)?Q(this,{group:"multimedia",label:s("חדרים"),value:e.area,items:[{id:"",label:s("הכל"),count:t.length,icon:"home"},{id:"--sep",label:"",divider:!0},...r.map(o=>({id:o.id,label:o.name,count:o.count,icon:"door"}))],onPick:o=>this.setFilters({area:o})}):W(this)}updated(){this.syncPair(),Pe(this.renderRoot,this.phone),super.updated()}get canEdit(){return this.phase==="ready"&&this.res.can_edit&&!X("layout_editor")}readStatus(){return A().status()}async listDevices(){return(await A().list({kind:ge})).devices}filtersFromParams(e){return M(e)}filtersToParams(e,t){return Se(e,t)}roomsInFloor(){return C(this.devices.filter(e=>!this.filters.floor||z([e],{...v,floor:this.filters.floor}).length))}startDraft(){return this.view()}get doc(){return this.res.installation}floorOrder(){return this.doc.floor_order.length?this.doc.floor_order:this.homeFloors}get hasFloors(){return Ce(this.status,this.devices)}view(){return Ee(this.doc,"players",this.floorOrder())}scrollHome(){super.scrollHome(),this.renderRoot.querySelector(".scr")?.scrollTo({top:0})}payload(e){const t=this.doc;if(!e){const a={...t.tabs};return delete a.players,{...t,tabs:a}}return{...Fe(t,"players",e),floor_order:!t.floor_order.length&&qe(e.floor_order,this.homeFloors)?[]:e.floor_order}}async save(e=!1){if(!(!this.draft||this.busy)){this.busy=!0,this.saveError="";try{this.res=await ee().saveLayout(this.payload(e?null:this.draft),this.res.revision),this.leaveEdit(),this.say(e?s("חזר לברירת המחדל"):s("נשמר"))}catch(t){t instanceof te&&t.code==="revision_conflict"?this.conflict=!0:this.saveError=se(t),this.busy=!1}}}sections(){const e={floors:this.hasFloors,floorOrder:this.floorOrder()};return this.editing&&this.draft?De(this.devices,this.draft,e):Re(z(this.devices,this.filters),this.view(),e)}chips(e,t,r){const a=this.draft,o=a.pinned.includes(e.key),l=a.cards[e.key]?.on??!0;return i`<span class="ecard" slot="edit">
      <button type="button" aria-label=${s("הקדם · {name}",{name:e.name})} title=${s("הקדם")} ?disabled=${t===0} @click=${()=>this.patchDraft(I(a,_(this.devices),e.key,-1))}>${c("arrowUp")}</button>
      <button type="button" aria-label=${s("אחר · {name}",{name:e.name})} title=${s("אחר")} ?disabled=${t===r-1} @click=${()=>this.patchDraft(I(a,_(this.devices),e.key,1))}>${c("arrowDown")}</button>
      <button type="button" aria-pressed=${String(o)} aria-label=${s("מועדף · {name}",{name:e.name})} title=${s("מועדף")} @click=${()=>this.patchDraft(ke(a,e.key))}>${c("star")}</button>
      <button type="button" aria-label=${`${l?s("הסתר"):s("הצג")} · ${e.name}`} title=${l?s("הסתר"):s("הצג")} @click=${()=>this.patchDraft(xe(a,e.key,{on:!l}))}>${c(l?"eye":"eyeOff")}</button>
    </span>`}card(e,t,r,a=!1){const o=this.editing&&!!this.draft,l=o&&!(this.draft.cards[e.key]?.on??!0),n=e.live.group.role==="member"?fe(e,this.devices):null;return i`<media-player-card data-fit-item ?data-off=${a} data-player-card=${e.key} .device=${e} .leader=${n&&n.key!==e.key?n:null} ?compact=${this.phone} ?editing=${o} ?data-dimmed=${l}
      @open-player=${u=>this.openPanel(u.detail.key)} @media-changed=${()=>this.scheduleRefresh(ae()?700:30)}>${o?this.chips(e,t,r):d}</media-player-card>`}section(e,t=0){const r=E(e.devices),a=p=>!this.fit.shows(t+p),o=e.devices.every((p,m)=>a(m)),l=(this.editing&&this.draft?this.draft:this.view()).group_by,n=!this.editing&&Ae(e,l,this.hasFloors),u=n&&!!this.status?.can.bulk&&r.playing>0,S=e.id==="pinned"||e.id==="all"||this.editing||!n&&e.id!==$?i`<h2>${y(L(e.label))}</h2>`:i`<h2><button type="button" class="shlink" data-group-open=${e.id} @click=${()=>this.setFilters(e.id===$?{floor:$,area:""}:{floor:e.id,area:""})}>${L(e.label)}${c("chevronBack")}</button></h2>`,w=e.id===$?i`<span class="n">${r.total}</span> ${s("ללא חדר")}`:i`${j(r.total,s("התקנים"),p=>i`<span class="n">${p}</span>`)}${r.playing?i` · ${j(r.playing,s("מנגנים"),p=>i`<em><span class="n">${p}</span></em>`)}`:d}`,f=u?i`<button type="button" class="btn sm quiet" data-floor-pause=${e.id} @click=${()=>void this.dialog?.pause({scope:"floor",id:e.id,name:e.label})}>${c("pause")}${s("עצור מוזיקה")}</button>`:d;return i`<section class="fsec" ?data-off=${o} aria-label=${e.label} data-group=${e.id}>
      <header class="sh"><div>${S}<small>${w}</small></div><span class="grow"></span>${f}</header>
      <div class="pgrid">${ie(e.devices,p=>p.key,(p,m)=>this.card(p,m,e.devices.length,a(m)))}</div>
    </section>`}summary(){if(this.phone||this.editing||this.phase!=="ready"||!this.devices.length)return"";const e=E(this.devices);return`${e.playing?s("{playing} מנגנים מתוך {total}",{playing:e.playing,total:e.total}):s("אין ניגון כרגע · {total} התקנים",{total:e.total})}${e.unavailable?s(" · {unavailable} לא זמין",{unavailable:e.unavailable}):""}`}floorAction(){const{floors:e,unplaced:t}=Le(this.devices,this.floorOrder()),r=this.hasFloors&&(e.length>1||t>0||!!this.filters.floor);return!this.editing&&this.phase==="ready"&&this.devices.length>0&&r?this.floorChip(e,t):d}header(){const e=this.filters,t=this.devices.filter(n=>z([n],{...v,floor:e.floor}).length),r=C(t),a=E(this.devices),o=!this.editing&&this.phase==="ready"&&this.devices.length>0,l=this.status?.library.state;return o?i`<div class=${F({dh:!0,compact:this.compactHeader})} data-mm-header>
      <div class="dh-row">
        ${this.roomsAsDropdown(r.length+1)?i`<span class="grow" data-rooms-in-shell></span>`:i`<div class="rooms" role="group" aria-label=${s("חדרים")} @pointerdown=${this.roomsDrag}>
          <button type="button" class="rc" aria-pressed=${String(!e.area)} data-room="" @click=${()=>this.setFilters({area:""})}>${s("הכל")}</button>
          ${r.map(n=>i`<button type="button" class="rc" aria-pressed=${String(e.area===n.id)} data-room=${n.id} @click=${()=>this.setFilters({area:n.id})}>${y(n.name)}</button>`)}
        </div>`}
      </div>
      <div class="dh-det">
        ${l&&l!=="ready"?i`<span class="chipx libchip" data-lib-state=${l}>${c("music")}${s("ספרייה לא זמינה")}</span>`:d}
        ${this.fit.pages>1?i`<sw-pager data-mm-pager .page=${this.fit.page} .pages=${this.fit.pages} @page-change=${n=>this.fit.go(n.detail.page)}></sw-pager>`:d}
        <sw-segmented radio size="sm" label=${s("סינון לפי מצב")} value=${e.state} @change=${n=>this.setFilters({state:N.find(u=>u.id===n.detail.value)?.id??""})}
          .options=${N.map(n=>({value:n.id,label:n.label,count:n.id==="playing"?String(a.playing):n.id==="unavailable"&&a.unavailable?String(a.unavailable):void 0,attrs:{"data-state-filter":n.id||"all"}}))}></sw-segmented>
        <label class="search">${c("search")}<span class="vh">${s("חיפוש נגן")}</span><input type="search" data-search placeholder=${s("חיפוש נגן או חדר")} .value=${e.q} @input=${n=>this.onSearch(n.target.value)} /></label>
      </div>
    </div>`:d}floorChip(e,t){const r=[{id:"",label:s("כל הקומות"),count:this.devices.length,icon:"home"},{id:"--sep",label:"",divider:!0},...e.map(a=>({id:a.id,label:a.name,count:a.count,icon:"layers"}))];return t&&r.push({id:"--sep2",label:"",divider:!0},{id:$,label:B,count:t,icon:"layers"}),i`<div class="flwrap"><sw-dropdown data-floor-menu label=${s("קומות")} icon="layers" dd-style=${re("multimedia")} dd-size=${oe("multimedia")} dd-ring=${ne("multimedia")} dd-panel=${le("multimedia")} .items=${r} .value=${this.filters.floor} @change=${a=>this.setFilters({floor:a.detail.id,area:""})}></sw-dropdown></div>`}skeleton(){const e=i`<div class="glass skc" aria-hidden="true"><span class="skl cv"></span><div class="tx"><span class="skl l1"></span><span class="skl l2"></span></div><span class="skl kn"></span><span class="skl bar"></span></div>`;return i`<div data-mm-state="loading" aria-busy="true"><div class="pgrid">${Array.from({length:this.phone?3:6},()=>e)}</div></div>`}editBar(){return i`<div class="editbar" data-mm-editbar>
      <span class="t">${c("edit")}${s("עריכת מסך הנגנים")}</span>
      <span class="grow"></span>
      ${this.conflict?i`<span class="note-bad" role="alert">${s("המסך נערך במקום אחר")}</span><button type="button" class="btn sm" @click=${()=>void this.reloadAfterConflict()}>${s("טען מחדש")}</button>`:d}
      ${this.saveError?i`<span class="note-bad" role="alert">${this.saveError}</span>`:d}
      <button type="button" class="btn sm quiet" data-mm-cancel ?disabled=${this.busy} @click=${()=>this.askCancel()}>${s("ביטול")}</button>
      <button type="button" class="btn sm quiet dz" data-mm-reset ?disabled=${this.busy} @click=${()=>this.confirm="reset"}>${s("ברירת מחדל")}</button>
      <button type="button" class="btn sm primary" data-mm-save ?disabled=${this.busy||!this.dirty||this.conflict} @click=${()=>void this.save()}>${c("check")}${s("שמור")}</button>
    </div>`}confirmDialog(){const e=this.confirm;if(!e)return i`<sw-dialog data-mm-confirm="closed"></sw-dialog>`;const t=e==="reset";return i`<sw-dialog open heading=${t?s("להחזיר את מסך הנגנים לברירת המחדל לכולם?"):s("לבטל את השינויים?")} data-mm-confirm=${e} @close=${()=>this.confirm=null}>
      <div class="dlg-acts">
        <sw-button data-mm-confirm-no autofocus @click=${()=>this.confirm=null}>${t?s("ביטול"):s("המשך עריכה")}</sw-button>
        <sw-button variant="danger" data-mm-confirm-yes @click=${()=>{t?(this.confirm=null,this.save(!0)):this.leaveEdit()}}>${t?s("החזר"):s("בטל שינויים")}</sw-button>
      </div></sw-dialog>`}body(){if(this.phase==="loading")return this.skeleton();if(this.phase==="error")return i`<div data-mm-state="error">${this.stateBox("warning",s("לא ניתן לטעון את הנגנים"),i`<button type="button" class="btn sm" data-mm-retry @click=${()=>{this.phase="loading",this.load()}}>${c("refresh")}${s("נסה שוב")}</button>`)}</div>`;if(this.phase==="forbidden")return i`<div data-mm-state="forbidden">${this.stateBox("speaker",s("אין הרשאת צפייה בנגנים"))}</div>`;if(this.phase==="disabled")return i`<div data-mm-state="disabled">${this.stateBox("power",s("המולטימדיה כבויה"))}</div>`;if(!this.devices.length){const l=this.status?.can.configure;return i`<div data-mm-state="empty">${this.stateBox("speaker",s("אין נגנים"),l?i`<a class="btn sm" href="#/system/multimedia">${s("להגדרות")}</a>`:void 0)}</div>`}const e=this.sections(),t=this.staleError?i`<div class="errbar" role="alert" data-mm-stale>${c("warning")}${s("הרענון האחרון נכשל. המצב עשוי להיות לא עדכני.")}<button type="button" class="btn sm" @click=${()=>void this.load()}>${s("נסה שוב")}</button></div>`:d;if(!e.length)return i`${t}<div data-mm-state="filtered">${this.stateBox("search",s("לא נמצאו נגנים"),je(this.filters)?i`<button type="button" class="btn sm" data-clear-filters @click=${()=>this.setFilters(v)}>${s("נקה סינון")}</button>`:void 0)}</div>`;let r=0;const a=e.map(l=>(r+=l.devices.length,r-l.devices.length));this.fit.sync(r,JSON.stringify(this.filters),`${e.map(l=>`${l.id}:${l.devices.map(n=>n.key).join(",")}`).join("|")}|${this.phone}`);const o=this.skin.bubble&&!this.editing?this.nowPlaying():null;return i`${t}${o?i`<media-now-hero .device=${o} @media-changed=${()=>this.scheduleRefresh(300)}></media-now-hero>`:d}<div class="groups" data-mm-state="ready">${e.map((l,n)=>this.section(l,a[n]))}</div>`}render(){const e=this.editing&&!!this.draft,t=this.body(),r=this.floorAction();return i`<sw-page class="page" wide heading=${s("נגנים ורמקולים")} subheading=${this.summary()} data-screen="multimedia-players">
      ${r===d?d:i`<div slot="actions" class="pacts">${r}</div>`}
      ${this.header()}
      ${e?i`<div class="editing-stack">${this.editBar()}</div>`:d}
      <div class=${F({scr:!0,editing:e})} data-mm-region @scroll=${this.onRegionScroll}>
        ${e?i`<div class="edit-layout"><multimedia-edit-panel class="edit-side" simple heading=${s("נגנים ורמקולים")} .draft=${this.draft} .devices=${_(this.devices)} scope="all" .floors=${ze(_(this.devices),this.draft).map(a=>a.id===_e?{...a,name:B}:a)} @layout-draft=${a=>this.patchDraft(a.detail)}></multimedia-edit-panel><div class="edit-cards">${t}</div></div>`:t}
      </div>
    </sw-page>
    <media-group-dialog @group-done=${()=>void this.load()}></media-group-dialog>
    ${this.confirmDialog()}
    ${this.playerKey?i`<media-player-panel .deviceKey=${this.playerKey} .open=${!0} @close=${()=>this.closePanel()}></media-player-panel>`:d}
    ${this.toast?i`<div class="toast" role="status" ${de()}>${c("check")}${this.toast}</div>`:d}`}};g.styles=[q,Oe,H`
    /* CR-CMP2-SEGMENTED-C-2450: on a phone the state filter stays one line and scrolls sideways (the .dh-det .seg rule of media-page) */
    @media (max-width: 767px) {
      .dh-det sw-segmented {
        --sw-seg-wrap: nowrap;
      }
      .dh-det sw-segmented::part(track) {
        overflow-x: auto;
        scrollbar-width: none;
      }
    }
    .shlink[disabled] {
      cursor: default;
    }
    .libchip {
      color: var(--dv-warning-text);
      background: var(--dv-warning-soft);
      border-color: transparent;
    }
    .pgrid > media-player-card {
      min-inline-size: 0;
    }
    /* the bubble skin: the pill rows in --sw-grid-min columns (row density = one column), the hero on top */
    :host([data-skin='bubble']) .pgrid {
      grid-template-columns: repeat(auto-fill, minmax(min(100%, max(var(--sw-grid-min), 280px)), 1fr));
      gap: var(--sw-gap-grid);
    }
    :host([data-skin='bubble']) media-now-hero {
      margin-block-end: 4px;
    }
    :host([data-skin='bubble']) .dh.compact {
      background: var(--sw-nav-glass);
      -webkit-backdrop-filter: var(--sw-glass-blur-nav);
      backdrop-filter: var(--sw-glass-blur-nav);
      box-shadow: none;
      border: 0;
    }
    .pacts {
      display: flex;
      align-items: center;
      gap: var(--sw-s-2);
    }
    /* the loading skeleton: one placeholder card per slot, in the card's own geometry */
    .skc {
      display: grid;
      grid-template-columns: var(--mm-cover-size) minmax(0, 1fr) auto;
      gap: var(--sw-s-3) var(--sw-s-4);
      align-items: center;
      padding: var(--sw-s-3) var(--sw-s-4) var(--sw-s-3) var(--sw-s-3);
    }
    .skc .cv {
      inline-size: var(--mm-cover-size);
      block-size: var(--mm-cover-size);
      border-radius: var(--mm-cover-radius);
    }
    .skc .tx {
      display: flex;
      flex-direction: column;
      gap: var(--sw-s-2);
    }
    .skc .l1 {
      block-size: 16px;
      inline-size: 55%;
    }
    .skc .l2 {
      block-size: 12px;
      inline-size: 40%;
    }
    .skc .kn {
      inline-size: 50px;
      block-size: 50px;
      border-radius: 50%;
    }
    .skc .bar {
      grid-column: 1 / -1;
      block-size: 40px;
      border-radius: var(--sw-r-pill);
    }
    .dlg-acts {
      display: flex;
      justify-content: flex-end;
      gap: var(--sw-s-2);
      padding-block-start: var(--sw-s-2);
    }
    /* MEDIA-POLISH-2331 (owner rule: a control screen never scrolls on a desktop). Below 1024 px wide - or on a window too short to
       hold the header and a row of cards - the region is transparent (display: contents) and the page scrolls exactly as before, with
       the compacting header. From 1024 x 560 the page takes the screen's height: the header (title, rooms, floors, state filter,
       search) and the edit bar stay in place and only the cards region scrolls, inside its own box. */
    .scr {
      display: contents;
    }
    @media (min-width: 1024px) and (min-height: 560px) {
      :host {
        overflow: hidden;
      }
      /* the shared frame (sw-page) takes the screen's height; its body is a flex column, the region its growing child */
      .page {
        block-size: 100%;
        min-block-size: 0;
        padding-block-end: 0;
      }
      .scr {
        display: block;
        flex: 1 1 auto;
        min-block-size: 0;
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        scrollbar-gutter: stable;
        /* the region spans the page's side padding, so its scrollbar sits at the screen's edge and a focus ring is never clipped */
        margin-inline: calc(-1 * var(--mm-pad));
        padding: var(--sw-s-1) var(--mm-pad) var(--sw-s-8);
      }
      /* NOSCROLL-1366-2437 (audit round 30 #5: this region scrolled 1,537 px at 1366x768, all the cards in one panel): outside the
         editor the region never scrolls; the cards that fit are page 1, the rest are on the next pages (the pager in the filter row) */
      :host([data-fit]) .scr:not(.editing) {
        overflow: hidden;
        scrollbar-gutter: auto;
        padding-block-end: var(--sw-s-5);
      }
      /* the cards of the other pages (and a section with none on this page) stay in the document, out of the layout */
      :host([data-fit]) [data-off] {
        display: none !important;
      }
      /* scrolled: the cards slide out under a soft fade instead of a hard cut against the filters */
      .scr.scrolled {
        --_mask: linear-gradient(180deg, transparent 0, #000 var(--sw-s-5));
        -webkit-mask-image: var(--_mask);
        mask-image: var(--_mask);
      }
    }
    @media (min-width: 1100px) and (min-height: 560px) {
      /* the editor: two panes that scroll on their own; the settings pane and the edit bar never leave the screen */
      .scr.editing {
        overflow: hidden;
        padding-block-end: var(--sw-s-4);
      }
      .scr.editing .edit-layout {
        block-size: 100%;
        align-items: stretch;
      }
      .scr.editing .edit-side {
        position: static;
        max-block-size: none;
        min-block-size: 0;
      }
      .scr.editing .edit-cards {
        min-block-size: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
        scrollbar-width: thin;
        padding: var(--sw-s-1);
      }
    }
  `];O([K()],g.prototype,"playerKey",2);O([D()],g.prototype,"filters",2);O([ce("media-group-dialog")],g.prototype,"dialog",2);g=O([G("multimedia-players")],g);export{g as MultimediaPlayers};
