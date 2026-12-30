import{b7 as L,n as I,E as g,o as h,a as A,K as j,bb as T,cn as V,b as i,A as o,b3 as s,df as b,q}from"./index-quW4A4Qy.js";import{K as D,a as x,b as H}from"./media-screens-Bn_oIx15.js";import{p as w,e as $,u as G,a as P,i as E,g as C}from"./media-players-8u3OaHOQ.js";import{g as y,m as l,n as k}from"./media-now-DP9JeG_5.js";import{r as M,p as N,l as S}from"./media-group-dialog-Blj4mMcz.js";var U=Object.defineProperty,Y=Object.getOwnPropertyDescriptor,p=(e,t,a,n)=>{for(var r=n>1?void 0:n?Y(t,a):t,d=e.length-1,u;d>=0;d--)(u=e[d])&&(r=(n?u(t,a,r):u(r))||r);return n&&r&&U(t,a,r),r};let c=class extends A{constructor(){super(...arguments),this.size="m",this.compact=!1,this.editing=!1,this.dimmed=!1,this.leader=null,this.pending=new Set,this.nack="",this.note="",this.shaking="",this.menu=!1,this.detail=null,this.detailBusy=!1,this.volOpen=!1,this.skin=new j(this),this.throttle=new D,this.timers=[],this.ticker=0,this.detailKey="",this.editRo=null,this.onEditSlot=e=>{const t=e.target.assignedElements({flatten:!0})[0];if(this.editRo?.disconnect(),this.editRo=null,!t||typeof ResizeObserver>"u"){this.style.removeProperty("--mm-edit-w");return}this.editRo=new ResizeObserver(()=>{const a=Math.ceil(t.getBoundingClientRect().width);a>0?this.style.setProperty("--mm-edit-w",`${a}px`):this.style.removeProperty("--mm-edit-w")}),this.editRo.observe(t)},this.onOutside=e=>{this.menu&&!e.composedPath().includes(this)&&(this.menu=!1)},this.onKey=e=>{e.key==="Escape"&&this.menu&&(this.menu=!1)}}connectedCallback(){super.connectedCallback(),T(this),window.addEventListener("pointerdown",this.onOutside,!0),window.addEventListener("keydown",this.onKey)}disconnectedCallback(){super.disconnectedCallback(),window.removeEventListener("pointerdown",this.onOutside,!0),window.removeEventListener("keydown",this.onKey);for(const e of this.timers)window.clearTimeout(e);this.timers=[],window.clearInterval(this.ticker),this.ticker=0,this.editRo?.disconnect(),this.editRo=null}willUpdate(e){e.has("device")&&this.device&&(this.detailKey!==this.device.key&&(this.detail=null,this.detailKey=this.device.key),this.menu&&!x(this.device.live)&&(this.menu=!1)),this.toggleAttribute("data-menu",this.menu)}updated(){const e=this.device,t=!!e&&e.live.play==="playing"&&e.live.power==="on"&&!!e.live.now.duration_s&&e.live.now.kind!=="station";t&&!this.ticker?this.ticker=window.setInterval(()=>this.requestUpdate(),1e3):!t&&this.ticker&&(window.clearInterval(this.ticker),this.ticker=0)}later(e,t){this.timers.push(window.setTimeout(e,t))}setPending(e,t){const a=new Set(this.pending);t?a.add(e):a.delete(e),this.pending=a}settle(e,t){this.setPending(e,!1),t.outcome==="rate_limited"?this.shake(e):(t.outcome==="not_confirmed"||t.outcome==="refused")&&(this.nack=e,this.note=t.message,this.later(()=>{this.nack="",this.note=""},6e3)),this.dispatchEvent(new CustomEvent("media-changed",{detail:{key:this.device.key,outcome:t.outcome},bubbles:!0,composed:!0}))}shake(e){this.shaking=e,this.later(()=>this.shaking="",300)}async send(e,t){if(!(!w(this.device,t)||this.pending.has(e))){if(e!=="power"&&e!=="source"&&!this.throttle.take())return this.shake(e);this.nack="",this.note="",this.setPending(e,!0),this.settle(e,await M(this.device.key,t))}}power(){this.send("power",{command:x(this.device.live)?"power_off":"power_on"})}toggle(){this.send("pb",{command:"transport",action:"play_pause"})}volume(e){const t=this.device,a=Math.max(0,Math.min(100,(t.live.volume.level??0)+e*2));this.send("volume",t.caps.volume_set?{command:"volume_set",level:a}:{command:"volume_step",direction:e>0?"up":"down"})}setVolume(e){const t=this.device,a=$(t),n=Math.max(0,Math.min(a??100,Math.round(e)));this.send("volume",{command:"volume_set",level:n})}async mute(){const e=this.device,t=e.live.volume.muted?G(e):null;t!==null&&w(e,{command:"volume_set",level:t})&&await M(e.key,{command:"volume_set",level:t}),this.send("mute",{command:"mute",muted:!e.live.volume.muted})}openPlayer(){this.menu=!1,this.dispatchEvent(new CustomEvent("open-player",{detail:{key:this.device.key},bubbles:!0,composed:!0}))}async toggleMenu(){if(this.menu=!this.menu,!(!this.menu||this.detail||this.detailBusy)){this.detailBusy=!0;try{const e=this.device.key,t=await V().get(e);this.device?.key===e&&(this.detail=t)}catch{this.menu=!1}finally{this.detailBusy=!1}}}pick(e){this.menu=!1,this.send("source",{command:"source",source_id:e})}art(e){const t=e.artwork?i`<img src=${H(e.artwork)} alt="" loading="lazy" />`:o;return i`<div class="art" style=${`--a1:${e.a1};--a2:${e.a2}`}>${y(e.glyph,void 0,"gl")}${t}</div>`}cover(e,t){const a=`${s("פתח נגן")} · ${e.name}`,n=this.pending.has("power")?i`<span class="pend"><i></i></span>`:o,r=this.editing;if(t.kind==="un")return i`<button class="cov un" type="button" ?disabled=${r} @click=${()=>this.openPlayer()} aria-label=${a}><span class="ctr">${l("wifiOff")}</span></button>`;if(t.kind==="off")return i`<button class="cov off" type="button" ?disabled=${r} @click=${()=>this.openPlayer()} aria-label=${a}><span class="ctr">${l(P(e)?"power":e.kind==="player"?"media":"speaker")}</span>${n}</button>`;if(t.kind==="rcv")return i`<button class="cov rcv" type="button" ?disabled=${r} @click=${()=>this.openPlayer()} aria-label=${a}><span class="ctr">${y(t.glyph)}<span>${k(t.tile)}</span></span>${n}</button>`;if(t.kind==="idle")return i`<button class="cov idle" type="button" ?disabled=${r} @click=${()=>this.openPlayer()} aria-label=${a}><span class="ctr">${l(e.kind==="player"?"media":"speaker")}</span>${n}</button>`;const d=t.playing?i`<span class="pilld"><i></i>${s("מנגן")}</span>`:i`<span class="pilld">${l("pause")}${s("מושהה")}</span>`,u=t.kind==="station"?i`<span class="live"><i></i>${s("חי")}</span>`:t.prog!==null?i`<span class="pb" style=${`--p:${Math.round(t.prog*100)}%`}><i></i></span>`:o;return i`<button class="cov" type="button" ?disabled=${r} @click=${()=>this.openPlayer()} aria-label=${a}>${this.art(t)}${d}${u}${n}</button>`}mainKey(e,t){const a=!e.can.control&&!e.can.power;if(t.kind==="un"||a)return o;if((e.kind==="receiver"||t.kind==="off")&&!P(e))return o;if(e.kind==="receiver"||t.kind==="off"){const v=x(e.live),f=!w(e,v?{command:"power_off"}:{command:"power_on"})||this.pending.has("power"),m=e.live.caps_known?!v&&!e.caps.power_on?s("אין הפעלה מרחוק"):v?s("כבה"):s("הפעל"):s("לא זמין");return i`<div class="main"><button type="button" class=${b({pw:!0,on:v,pend:this.pending.has("power"),nack:this.nack==="power",shake:this.shaking==="power"})} aria-pressed=${String(v)} aria-label=${`${m} · ${e.name}`} title=${m} ?disabled=${f} @click=${()=>this.power()}>${l("power")}</button></div>`}const n=t.playing,r=t.kind==="idle",d=n?s("השהה"):r?s("נגן"):s("המשך"),u=!w(e,{command:"transport",action:"play_pause"})||this.pending.has("pb");return i`<div class="main"><button type="button" class=${b({pk:!0,idle:r,pend:this.pending.has("pb"),nack:this.nack==="pb",shake:this.shaking==="pb"})} aria-label=${`${d} · ${e.name}`} title=${d} ?disabled=${u} @click=${()=>this.toggle()}>${l(n?"pause":"play")}</button></div>`}volumeControls(e){if(!e.can.control||!(e.caps.volume_set||e.caps.volume_step))return o;const t=e.live.volume.level,a=$(e),n=w(e,e.caps.volume_set?{command:"volume_set",level:(t??0)+2}:{command:"volume_step"})&&(a===null||(t??0)<a),r=w(e,e.caps.volume_set?{command:"volume_set",level:(t??0)-2}:{command:"volume_step"})&&(t??0)>0;return i`<span class=${b({vrock:!0,muted:!!e.live.volume.muted,shake:this.shaking==="volume"})} role="group" aria-label=${`${s("עוצמה")} · ${e.name}`}>
      <button type="button" aria-label=${s("הנמך")} ?disabled=${!r} @click=${()=>this.volume(-1)}>${l("minus")}</button>
      <span class="vv"><span class="n">${t??"—"}</span></span>
      <button type="button" aria-label=${s("הגבר")} ?disabled=${!n} @click=${()=>this.volume(1)}>${l("plus")}</button>
    </span>`}muteButton(e){if(!e.can.control||!e.caps.mute)return o;const t=!!e.live.volume.muted,a=t?s("בטל השתקה"):s("השתק");return i`<button type="button" class=${b({rb:!0,muted:t,shake:this.shaking==="mute"})} aria-pressed=${String(t)} aria-label=${a} title=${a} @click=${()=>this.mute()}>${l(t?"volOff":"vol")}</button>`}sourceMenu(e){if(!this.menu)return o;const t=this.detail;if(!t)return i`<div class="pop" role="menu" aria-label=${s("בחירת מקור")}><div class="wait">${s("טוען…")}</div></div>`;const a=e.live.now.source_id;return i`<div class="pop" role="menu" aria-label=${s("בחירת מקור")}>
      ${t.sources.map(n=>i`<button type="button" role="menuitemradio" aria-checked=${String(a===n.id)} @click=${()=>this.pick(n.id)}>${y(n.glyph)}${k(n.label)}${a===n.id?i`<span class="ck">${l("check")}</span>`:o}</button>`)}
    </div>`}controls(e,t){const a=e.kind==="receiver"?i`<button type="button" class="rbtn" aria-label=${`${s("שלט")} · ${e.name}`} @click=${()=>this.openPlayer()}>${l("remote")}${s("שלט")}</button>`:i`<button type="button" class="rbtn" aria-label=${`${s("נגן")} · ${e.name}`} @click=${()=>this.openPlayer()}>${s("נגן")}${l("music")}</button>`;if(t.kind==="un")return i`<span class="unl">${l("wifiOff")}${t.line}</span><span class="grow"></span>${a}`;if(!e.can.control&&!e.can.power)return o;if(t.kind==="off")return i`<span class="grow"></span>${a}`;const r=e.can.power&&e.caps.sources?i`<button type="button" class=${b({rb:!0,shake:this.shaking==="source"})} aria-haspopup="menu" aria-expanded=${String(this.menu)} aria-label=${s("מקור: {name}",{name:e.live.now.label||e.name})} title=${s("מקור")} @click=${()=>void this.toggleMenu()}>${l("input")}</button>`:o;return i`${this.volumeControls(e)}${this.muteButton(e)}${r}<span class="grow"></span>${a}`}bubbleKeys(e,t){const a=this.mainKey(e,t),n=!e.can.control&&!e.can.power,r=i`<button type="button" class="rbtn" aria-label=${`${e.kind==="receiver"?s("שלט"):s("נגן")} · ${e.name}`} @click=${()=>this.openPlayer()}>${l(e.kind==="receiver"?"remote":"music")}</button>`;if(t.kind==="un")return i`<div class="main">${r}</div>`;if(n)return i`<div class="main">${a===o?o:a}</div>`;const u=e.can.control&&e.caps.volume_set&&t.kind!=="off"?i`<button type="button" class="vb" aria-label=${`${s("עוצמה")} · ${e.name}`} aria-expanded=${String(this.volOpen)} aria-controls="vol" @click=${()=>this.volOpen=!this.volOpen}>${l(e.live.volume.muted?"volOff":"vol")}</button>`:t.kind==="off"?o:this.volumeControls(e),v=e.can.power&&e.caps.sources&&t.kind!=="off"?i`<button type="button" class=${b({rb:!0,shake:this.shaking==="source"})} aria-haspopup="menu" aria-expanded=${String(this.menu)} aria-label=${s("מקור: {name}",{name:e.live.now.label||e.name})} title=${s("מקור")} @click=${()=>void this.toggleMenu()}>${l("input")}</button>`:o;return i`<div class="main">${u}${v}${r}${a===o?o:a}</div>`}bubbleSlider(e,t){const a=e.live.volume.level??0,n=$(e),r=this.mainKey(e,t);return i`<div class="vmorph" id="vol" data-volume-morph>
      <sw-pill variant="slider" density="compact" .icon=${e.live.volume.muted,"volume"} label=${e.live.volume.muted?s("מושתק"):s("עוצמה")} .state=${`${a}%${n!==null?` · ${s("עד {n}%",{n})}`:""}`} .value=${a/100} on keep-text fill-color="var(--sw-accent-soft)" ?unavailable=${this.pending.has("volume")} ?accent=${!!e.live.volume.muted}
        @toggle=${()=>void this.mute()} @icon-click=${()=>void this.mute()} @change=${d=>this.setVolume(d.detail.value*100)}></sw-pill>
      <button type="button" class="rb" aria-label=${s("סגור את העוצמה")} data-volume-close @click=${()=>this.volOpen=!1}>${l("close")}</button>
      ${r===o?o:r}
    </div>`}render(){const e=this.device;if(!e)return o;const t=this.leader,a=N(e,t),n=!!a.rgb&&(a.playing||a.paused);if(this.skin.bubble){const m=E(e)?null:C(e),B=[e.live.group.role==="member"||a.kind==="un"?"":e.area_name??"",a.kind==="un"?s("לא זמין"):a.line].filter(Boolean).join(" · "),K=this.note?i`<small class="bad" role="status">${this.note}</small>`:i`<small>${B}${!this.note&&a.title?i` · ${k(a.title)}`:o}</small>`,R=m?i`<span class=${b({gchip:!0,warn:m.kind==="conflict"})}>${l(m.kind==="conflict"?"warning":"group")}${m.text}</span>`:o,O=this.volOpen&&e.can.control&&e.caps.volume_set&&a.kind!=="off";return i`<article class=${b({pcard:!0,glass:!0,lit:n,paused:a.paused,un:a.kind==="un",morph:O})} aria-label=${e.name} data-device=${e.key} data-kind=${e.kind} data-state=${a.kind} data-group-role=${e.live.group.role} data-leader=${S(e,t)??""}>
        <div class="edit-slot"><slot name="edit" @slotchange=${this.onEditSlot}></slot></div>
        ${O?this.bubbleSlider(e,a):i`${this.cover(e,a)}<div class="tx"><b>${k(e.name)}</b><span class="st">${K}${R}</span></div>${this.editing?o:this.bubbleKeys(e,a)}`}
        ${this.sourceMenu(e)}
      </article>`}const r=this.controls(e,a),d=E(e)?null:C(e),u=[e.live.group.role==="member"||a.kind==="un"?"":e.area_name??"",a.kind==="un"?s("לא זמין"):a.line].filter(Boolean).join(" · "),v=this.note?i`<small class="bad" role="status">${this.note}</small>`:i`<small>${u}</small>`,z=d?i`<span class=${b({gchip:!0,warn:d.kind==="conflict"})}>${l(d.kind==="conflict"?"warning":"group")}${d.text}</span>`:o,_=!this.note&&a.title?i`<small class="now">${k(a.title)}${a.sub?i` · ${k(a.sub)}`:o}</small>`:o,f=S(e,t);return i`<article class=${b({pcard:!0,glass:!0,lit:n,paused:a.paused,un:a.kind==="un"})} style=${n?`--art:${a.rgb}`:""} aria-label=${e.name} data-device=${e.key} data-kind=${e.kind} data-state=${a.kind} data-group-role=${e.live.group.role} data-leader=${f??""}>
      <span class="gbox" aria-hidden="true">${n?this.art(a):o}</span>
      <div class="edit-slot"><slot name="edit" @slotchange=${this.onEditSlot}></slot></div>
      ${this.cover(e,a)}
      <div class="tx"><b>${k(e.name)}</b><span class="st">${v}${z}</span>${_}</div>
      ${this.editing?o:this.mainKey(e,a)}
      ${r===o?o:i`<div class="sctl" ?inert=${this.editing}>${r}</div>`}
      ${this.sourceMenu(e)}
    </article>`}};c.styles=[L,I`
    :host {
      display: block;
      position: relative;
      min-inline-size: 0;
      color: var(--dv-text);
      font-family: var(--dv-font);
    }
    :host([data-menu]) {
      z-index: 20;
    }
    .pcard {
      position: relative;
      display: grid;
      grid-template-columns: var(--mm-cover-size) minmax(0, 1fr) auto;
      grid-template-areas: 'cov tx main' 'ctl ctl ctl';
      gap: 12px 14px;
      align-items: center;
      padding: 10px 14px 12px 10px;
      padding-inline: 10px 14px;
      min-inline-size: 0;
      transition: box-shadow var(--mm-motion) var(--mm-ease), transform var(--mm-motion) var(--mm-ease), border-color var(--mm-motion);
    }
    .gbox {
      position: absolute;
      inset: 0;
      border-radius: inherit;
      overflow: hidden;
      z-index: 0;
      pointer-events: none;
    }
    .gbox .art {
      inset: -35%;
      filter: blur(var(--mm-art-glow-blur)) saturate(1.5);
      opacity: var(--mm-art-glow-alpha);
      -webkit-mask-image: var(--mm-fade-art);
      mask-image: var(--mm-fade-art);
    }
    .gbox::after {
      content: '';
      position: absolute;
      inset: 0;
      background: var(--mm-art-veil);
    }
    .pcard > :not(.gbox):not(.pop):not(.edit-slot) {
      position: relative;
      z-index: 1;
    }
    .pcard.lit {
      border-color: rgb(var(--art) / 0.34);
      box-shadow: 0 22px 56px rgb(var(--art) / var(--mm-art-halo-alpha)), var(--dv-shadow-1);
    }
    .pcard.paused .gbox {
      opacity: 0.55;
    }
    @media (hover: hover) and (prefers-reduced-motion: no-preference) {
      :host(:not([editing])) .pcard:not(.un):hover {
        transform: translateY(var(--dv-hover-lift));
        box-shadow: var(--dv-shadow-2);
      }
      :host(:not([editing])) .pcard.lit:hover {
        box-shadow: 0 26px 60px rgb(var(--art) / calc(var(--mm-art-halo-alpha) + 0.08)), var(--dv-shadow-2);
      }
    }
    .pcard.un {
      background: var(--dv-surface-2);
      box-shadow: none;
      border-style: dashed;
      border-color: var(--dv-border-strong);
    }
    .edit-slot {
      position: absolute;
      inset: 0;
      z-index: 6;
      pointer-events: none;
    }
    .edit-slot ::slotted(*) {
      pointer-events: auto;
    }
    /* POLISH4-WP1 (MEDIA-POLISH-2331 5.2): while editing, the text column keeps clear of the edit chips (measured into --mm-edit-w by
       the edit slot), so a long name ("רמקול חדר אורחים") ends in an ellipsis before the chips instead of running under them */
    :host([editing]) .tx {
      padding-inline-end: var(--mm-edit-w, 0px);
    }
    :host([data-dimmed]) .pcard {
      opacity: 0.45;
    }
    :host([editing]) .pcard {
      outline: 2px dashed color-mix(in srgb, var(--dv-accent) 55%, transparent);
      outline-offset: 4px;
    }
    /* the cover */
    .cov {
      grid-area: cov;
      position: relative;
      display: block;
      inline-size: var(--mm-cover-size);
      block-size: var(--mm-cover-size);
      border-radius: var(--mm-cover-radius);
      overflow: hidden;
      border: 0;
      padding: 0;
      background: var(--mm-screen-off);
      color: var(--sw-on-video);
      cursor: pointer;
      isolation: isolate;
      box-shadow: var(--mm-cover-shadow);
      transition: transform var(--sw-t-press) var(--mm-ease);
    }
    .cov:active {
      transform: scale(0.97);
    }
    .cov::after {
      content: '';
      position: absolute;
      inset: 0;
      z-index: 5;
      border-radius: inherit;
      box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.16);
      background: linear-gradient(118deg, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0) 40%);
      pointer-events: none;
    }
    .cov .ctr {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-3xl);
      z-index: 2;
    }
    .cov .ctr .ic {
      stroke-width: 1.5;
    }
    .cov.off,
    .cov.un,
    .cov.idle {
      box-shadow: none;
    }
    .cov.un {
      background: repeating-linear-gradient(135deg, var(--dv-surface-3) 0 10px, transparent 10px 20px), var(--dv-surface-2);
    }
    .cov .pilld {
      position: absolute;
      inset-block-start: 7px;
      inset-inline-start: 7px;
      z-index: 3;
      block-size: 22px;
      padding-inline: 8px;
      font-size: var(--sw-fs-xs);
    }
    .cov .pb {
      position: absolute;
      inset-inline: 8px;
      inset-block-end: 6px;
      block-size: 3px;
      border-radius: var(--sw-r-pill);
      background: var(--mm-on-art-track);
      z-index: 3;
      overflow: hidden;
    }
    .cov .pb i {
      display: block;
      block-size: 100%;
      inline-size: var(--p, 0%);
      background: var(--sw-on-video);
      border-radius: var(--sw-r-pill);
    }
    .cov .live {
      position: absolute;
      inset-block-end: 7px;
      inset-inline-start: 8px;
      z-index: 3;
      display: inline-flex;
      align-items: center;
      gap: 5px;
      font-size: var(--sw-fs-2xs);
      font-weight: 700;
      color: var(--sw-on-video);
      text-shadow: 0 1px 4px color-mix(in srgb, var(--sw-video-shadow-ink) 40%, transparent);
    }
    .cov .live i {
      inline-size: 6px;
      block-size: 6px;
      border-radius: 50%;
      background: var(--sw-danger);
      box-shadow: 0 0 6px var(--sw-danger);
      animation: blink calc(var(--sw-t-med) * 8) ease-in-out infinite;
    }
    @keyframes blink {
      50% {
        opacity: 0.35;
      }
    }
    .cov .pend {
      position: absolute;
      inset: 0;
      display: grid;
      place-items: center;
      background: var(--mm-on-art-pending);
      z-index: 4;
      -webkit-backdrop-filter: var(--sw-perf-blur, blur(3px));
      backdrop-filter: var(--sw-perf-blur, blur(3px));
    }
    .cov .pend i {
      inline-size: 26px;
      block-size: 26px;
      border-radius: 50%;
      border: 3px solid var(--mm-on-art-spinner);
      border-top-color: var(--sw-on-video);
      animation: mm-spin calc(var(--sw-t-med) * 4) linear infinite;
    }
    .cov.rcv {
      background: var(--mm-key-bg);
      color: var(--dv-text);
      box-shadow: var(--mm-key-shadow);
    }
    .cov.rcv .ctr {
      color: var(--dv-text);
      display: flex;
      flex-direction: column;
      gap: 4px;
      font-size: var(--sw-fs-xs);
      font-weight: 600;
      padding: 8px;
      text-align: center;
      line-height: 1.2;
    }
    .cov.rcv .ctr .ic {
      font-size: var(--sw-fs-3xl);
      color: var(--dv-text-2);
    }
    .cov.rcv .ctr span {
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    /* name, state, title */
    .tx {
      grid-area: tx;
      align-self: center;
      min-inline-size: 0;
      display: flex;
      flex-direction: column;
      gap: 3px;
      line-height: 1.3;
    }
    /* R5-MEDIA-ENERGY-297 (HOMEFABLE type scale): the player name is the card's title - 20 px / 800 in the heading ink */
    .tx b {
      font-size: var(--sw-fs-2xl);
      font-weight: 800;
      letter-spacing: -0.02em;
      color: var(--sw-heading, var(--dv-text));
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .tx .st {
      display: flex;
      align-items: center;
      gap: 6px 8px;
      min-inline-size: 0;
      flex-wrap: wrap;
    }
    .tx small {
      font-size: var(--sw-fs-base);
      color: var(--dv-text-2);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      flex: 0 1 auto;
    }
    .tx small.now {
      color: var(--dv-text);
      font-weight: 500;
      unicode-bidi: plaintext;
      text-align: start;
    }
    .tx small.bad {
      color: var(--dv-danger);
      font-weight: 600;
    }
    .gchip {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      block-size: 24px;
      padding-inline: 7px 9px;
      border-radius: var(--sw-r-pill);
      background: var(--dv-accent-soft);
      color: var(--dv-accent-text);
      font-size: var(--sw-fs-xs);
      font-weight: 600;
      white-space: nowrap;
      max-inline-size: 100%;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .gchip .ic {
      font-size: var(--sw-fs-base);
    }
    .gchip.warn {
      background: var(--dv-warning-soft);
      color: var(--dv-warning-text);
    }
    .main {
      grid-area: main;
      align-self: center;
    }
    /* play / pause: the dark key of the remote's playback row */
    .pk {
      position: relative;
      flex: none;
      inline-size: 50px;
      block-size: 50px;
      border-radius: 50%;
      border: 0;
      display: grid;
      place-items: center;
      background: var(--dv-text);
      color: var(--mm-text-inverse);
      box-shadow: 0 8px 20px rgba(0, 0, 0, 0.2);
      transition: transform var(--sw-t-press) var(--mm-ease), background var(--mm-motion), box-shadow var(--mm-motion);
    }
    .pk .ic {
      font-size: var(--sw-fs-3xl);
      stroke-width: 2;
    }
    .pk:active {
      transform: scale(0.92);
    }
    .pk.idle {
      background: var(--mm-key-bg);
      color: var(--dv-text);
      box-shadow: var(--mm-key-shadow);
    }
    .pk[disabled] {
      opacity: 0.38;
      pointer-events: none;
      box-shadow: none;
    }
    .pk.pend::after {
      content: '';
      position: absolute;
      inset: -5px;
      border-radius: 50%;
      border: 2px solid transparent;
      border-top-color: var(--dv-accent);
      animation: mm-spin calc(var(--sw-t-med) * 4) linear infinite;
    }
    .pk.nack {
      box-shadow: 0 0 0 3px var(--dv-danger-soft), 0 0 0 1.5px var(--dv-danger);
    }
    .sctl {
      grid-area: ctl;
      display: flex;
      align-items: center;
      gap: 8px;
      min-inline-size: 0;
      flex-wrap: wrap;
    }
    .unl {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      font-size: var(--sw-fs-sm);
      color: var(--dv-text-2);
    }
    .unl .ic {
      color: var(--dv-danger);
    }
    .pop {
      inset-block-start: calc(100% - 10px);
      inset-inline-start: 10px;
    }
    .pop .wait {
      padding: 14px;
      color: var(--dv-text-2);
      font-size: var(--sw-fs-base);
    }
    :host([compact]) .pcard,
    :host([data-size='s']) .pcard {
      gap: 10px 12px;
      padding: 8px 10px 10px 8px;
      padding-inline: 8px 10px;
    }
    :host([compact]) .tx b,
    :host([data-size='s']) .tx b {
      font-size: var(--sw-fs-lg);
    }
    :host([compact]) .pk,
    :host([data-size='s']) .pk {
      inline-size: 46px;
      block-size: 46px;
    }
    :host([compact]) .pop,
    :host([data-size='s']) .pop {
      inset-inline-start: 8px;
    }
    /* ---- the Bubble skin (phase C): the card is a pill row - a round cover ring, the name and the state, the play key and
       the volume button at the end; the volume button MORPHS the row into a slider (mute · slider · % · close · play), as in
       the Bubble Card video. No blur, no shadow: a scrolling list stays cheap on a phone. ---- */
    :host([data-skin='bubble']) .pcard {
      --mm-cover-size: calc(var(--sw-icon-ring) * var(--sw-look-scale));
      grid-template-columns: auto minmax(0, 1fr) auto;
      grid-template-areas: 'cov tx main';
      gap: 6px 10px;
      padding: 6px 8px;
      min-block-size: calc(var(--sw-pill-h) * var(--sw-look-scale));
      border-radius: var(--sw-r-pill);
      border: 0;
      background: var(--sw-surface);
      box-shadow: none;
      transition: background var(--sw-t-state) var(--sw-ease);
    }
    :host([data-skin='bubble']) .pcard.lit {
      background: var(--sw-lit);
      color: var(--sw-on-lit);
      box-shadow: none;
    }
    :host([data-skin='bubble']) .pcard.lit .tx small,
    :host([data-skin='bubble']) .pcard.lit .tx small.now {
      color: inherit;
      opacity: 0.86;
    }
    :host([data-skin='bubble']) .pcard.paused {
      background: var(--sw-lit-soft);
      color: var(--sw-text);
    }
    :host([data-skin='bubble']) .pcard.paused .gbox,
    :host([data-skin='bubble']) .pcard .gbox {
      display: none;
    }
    :host([data-skin='bubble']) .pcard.un {
      background: var(--sw-surface);
      opacity: 0.6;
      border: 0;
    }
    :host([data-skin='bubble']) .cov {
      min-inline-size: var(--sw-touch-desktop);
      min-block-size: var(--sw-touch-desktop);
      border-radius: 50%;
      box-shadow: none;
      background: var(--sw-surface-2);
      color: var(--sw-text);
    }
    :host([data-skin='bubble']) .cov::after {
      display: none;
    }
    :host([data-skin='bubble']) .cov .pilld,
    :host([data-skin='bubble']) .cov .pb,
    :host([data-skin='bubble']) .cov .live {
      display: none;
    }
    :host([data-skin='bubble']) .cov .ctr {
      font-size: var(--sw-fs-2xl);
      color: inherit;
    }
    :host([data-skin='bubble']) .cov.rcv .ctr span {
      display: none;
    }
    :host([data-skin='bubble']) .cov.rcv .ctr .ic {
      font-size: var(--sw-fs-2xl);
      color: inherit;
    }
    :host([data-skin='bubble']) .tx b {
      font-size: calc(var(--sw-fs-name) * var(--sw-look-scale));
      font-weight: var(--sw-fw-semibold);
    }
    :host([data-skin='bubble']) .tx small {
      font-size: calc(var(--sw-fs-state) * var(--sw-look-scale));
    }
    :host([data-skin='bubble']) .tx .st {
      flex-wrap: nowrap;
    }
    :host([data-skin='bubble']) .gchip {
      block-size: 22px;
      padding-inline: 8px;
      background: rgba(0, 0, 0, 0.12);
      color: inherit;
    }
    /* the end of the row: play / power, the volume button (morph), mute, source and "נגן" as round sub-buttons */
    :host([data-skin='bubble']) .main {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
      justify-content: flex-end;
    }
    :host([data-skin='bubble']) .pk,
    :host([data-skin='bubble']) .pw,
    :host([data-skin='bubble']) .rb,
    :host([data-skin='bubble']) .vb {
      inline-size: calc(var(--sw-sub) * var(--sw-look-scale));
      block-size: calc(var(--sw-sub) * var(--sw-look-scale));
      min-inline-size: var(--sw-touch-desktop);
      min-block-size: var(--sw-touch-desktop);
      box-shadow: none;
      border: 0;
      border-radius: 50%;
      display: grid;
      place-items: center;
      padding: 0;
    }
    :host([data-skin='bubble']) .pk {
      background: var(--sw-text);
      color: var(--sw-bg);
    }
    :host([data-skin='bubble']) .pk .ic {
      font-size: var(--sw-fs-2xl);
    }
    :host([data-skin='bubble']) .pcard.lit .pk {
      background: var(--sw-video-scrim-strong);
      color: var(--sw-on-video);
    }
    /* COLOR-LITERAL-A-2480: the Bubble skin's quiet well under the player keys and pills, written once (the same literal) */
    :host([data-skin='bubble']) {
      --mpc-well: rgba(0, 0, 0, 0.1);
    }
    :host([data-skin='bubble']) .pk.idle,
    :host([data-skin='bubble']) .pw,
    :host([data-skin='bubble']) .rb,
    :host([data-skin='bubble']) .vb {
      background: var(--mpc-well);
      color: inherit;
    }
    :host([data-skin='bubble']) .pw.on {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
      box-shadow: none;
    }
    :host([data-skin='bubble']) .rb.muted {
      background: var(--sw-danger-soft);
      color: var(--sw-danger-text);
      box-shadow: none;
    }
    :host([data-skin='bubble']) .vb[aria-expanded='true'] {
      background: var(--sw-accent);
      color: var(--sw-text-inverse);
    }
    :host([data-skin='bubble']) .sctl {
      display: none;
    }
    :host([data-skin='bubble']) .main .rbtn {
      min-block-size: var(--sw-touch-desktop);
      border: 0;
      border-radius: var(--sw-r-pill);
      background: var(--mpc-well);
      color: inherit;
      box-shadow: none;
      padding-inline: 12px;
    }
    /* the morph: the whole row becomes mute · the slider pill · close · the main key */
    :host([data-skin='bubble']) .vmorph {
      grid-column: 1 / -1;
      grid-row: 1;
      min-inline-size: 0;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    :host([data-skin='bubble']) .vmorph sw-pill {
      flex: 1 1 120px;
      min-inline-size: 0;
      --pill-base: var(--mpc-well);
      --sw-pill-h: 44px;
    }
    :host([data-skin='bubble']) .pcard.morph .cov {
      display: none;
    }
    :host([data-skin='bubble']) .pop {
      border: 0;
      border-radius: var(--sw-r-lg);
      /* the player's menu is never see-through (owner 2026-10-13): the skin's opaque menu surface, nothing blurred behind it */
      background: var(--sw-menu-surface);
      -webkit-backdrop-filter: none;
      backdrop-filter: none;
      box-shadow: var(--sw-shadow-3);
    }
    @media (max-width: 1100px) {
      :host([data-skin='bubble']) .pk,
      :host([data-skin='bubble']) .pw,
      :host([data-skin='bubble']) .rb,
      :host([data-skin='bubble']) .vb {
        min-inline-size: 44px;
        min-block-size: 44px;
      }
      :host([data-skin='bubble']) .cov {
        min-inline-size: 44px;
        min-block-size: 44px;
      }
    }
    @media (prefers-reduced-motion: reduce) {
      :host([data-skin='bubble']) .pcard {
        transition: none;
      }
    }
  `];p([g({attribute:!1})],c.prototype,"device",2);p([g({reflect:!0,attribute:"data-size"})],c.prototype,"size",2);p([g({type:Boolean,reflect:!0})],c.prototype,"compact",2);p([g({type:Boolean,reflect:!0})],c.prototype,"editing",2);p([g({type:Boolean,reflect:!0,attribute:"data-dimmed"})],c.prototype,"dimmed",2);p([g({attribute:!1})],c.prototype,"leader",2);p([h()],c.prototype,"pending",2);p([h()],c.prototype,"nack",2);p([h()],c.prototype,"note",2);p([h()],c.prototype,"shaking",2);p([h()],c.prototype,"menu",2);p([h()],c.prototype,"detail",2);p([h()],c.prototype,"detailBusy",2);p([h()],c.prototype,"volOpen",2);c=p([q("media-player-card")],c);
